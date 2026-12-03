import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { Pool } from "pg";
import { PROPOSED_TARGET, assertExecutionGate, validateTargetIdentity, verifyImageDigest, verifyManifest } from "./phase-3a-upgrade-rehearsal.mjs";

const LOCK_KEY = "852004021";
const LEDGER_NAME_OVERRIDES = Object.freeze({ "032_tenant_authorization_isolated_candidate": "032_tenant_authorization_capability", "033_team_member_invitations_isolated_candidate": "033_team_member_invitations_capability" });
const RECOVERY_SCOPE = "RECOVERY_R1_BASELINE";
const RECOVERY_R2_SCOPE = "RECOVERY_R2_BASELINE";
const capabilityBrand = Symbol("recovery-execution-capability");
function isBaselineScope(scope) {
  const identifiers = scope.map((file) => Number(file.slice(0, 3)));
  const sixes = identifiers.filter((number) => number === 6).length;
  return scope.length === 26 && sixes === 2 && identifiers.every((number) => number >= 1 && number <= 25);
}
function targetFromConfig(config = {}) { return { ...PROPOSED_TARGET, ...(config.target || {}) }; }
function assertNoAmbientDatabaseUrl() { if (process.env.DATABASE_URL) throw new Error("Ambient DATABASE_URL is forbidden"); }
function explicitTransaction(sql = "") { return /^\s*(?:\/\*[\s\S]*?\*\/|--[^\r\n]*\s*)*(?:BEGIN|START\s+TRANSACTION)\b/i.test(sql); }
export function createRecoveryBaselineCapability({ argv = [], env = process.env, target, rows, authorizedRunner = "phase3a-recovery-execution", recoveryId = "r1" } = {}) {
  const suffix = recoveryId === "r2" ? "r2" : "r1";
  const scopeName = suffix === "r2" ? RECOVERY_R2_SCOPE : RECOVERY_SCOPE;
  const targetId = `phase3a-recovery-${suffix}`;
  const port = suffix === "r2" ? "55496" : "55495";
  const database = `eazinvoice_phase3a_recovery_${suffix}`;
  if (!argv.includes("--execute-recovery") || !argv.includes(`--authorize-recovery-${suffix}`)) throw new Error("Recovery baseline authorization flags are required");
  if (env.PHASE3A_RECOVERY_EXECUTION_APPROVED !== "true" || env.PHASE3A_EXECUTION_APPROVED === "true") throw new Error("Recovery baseline authorization is invalid or ambiguous");
  if (env.PHASE3A_TARGET_ID !== targetId || authorizedRunner !== "phase3a-recovery-execution") throw new Error("Recovery baseline target or runner is invalid");
  if (!target || target.targetId !== targetId || target.host !== "127.0.0.1" || String(target.port) !== port || target.database !== database) throw new Error("Recovery baseline target identity mismatch");
  const scope = (rows || []).map((row) => row.file);
  if (!isBaselineScope(scope)) throw new Error("Recovery baseline migration scope must contain 001-025, including both 006 migrations");
  return Object.freeze({ purpose: scopeName, targetId: target.targetId, scopeHash: crypto.createHash("sha256").update(scope.join("\n")).digest("hex"), runner: authorizedRunner, [capabilityBrand]: true });
}
export function validateMigrationAuthorization({ purpose = "A1_UPGRADE", authorized, capability, target, rows } = {}) {
  if (purpose === "A1_UPGRADE") { if (target?.targetId === "phase3a-recovery-r1") throw new Error("A1 execution cannot target Recovery R1"); if (authorized !== true) throw new Error("A1 migration execution requires explicit authorization"); assertExecutionGate(); return true; }
  if (![RECOVERY_SCOPE, RECOVERY_R2_SCOPE].includes(purpose) || !capability || capability[capabilityBrand] !== true || capability.purpose !== purpose || capability.targetId !== target?.targetId || capability.runner !== "phase3a-recovery-execution") throw new Error("Recovery migration authorization capability is invalid");
  const scope = (rows || []).map((row) => row.file); if (!isBaselineScope(scope) || crypto.createHash("sha256").update(scope.join("\n")).digest("hex") !== capability.scopeHash) throw new Error("Recovery migration scope changed");
  return true;
}
export async function loadVerifiedMigration(row) {
  const bytes = await fs.readFile(row.path);
  const actual = crypto.createHash("sha256").update(bytes).digest("hex");
  if (actual !== row.sha256) throw new Error(`Checksum mismatch: ${row.file}`);
  const sql = bytes.toString("utf8");
  return sql.startsWith("\uFEFF") ? sql.slice(1) : sql;
}
export function classifySqlState(error, expected) { const actual = error?.code || null; if (expected && actual !== expected) throw Object.assign(new Error(`Unexpected SQLSTATE: expected ${expected}, got ${actual || "none"}`), { code: "SQLSTATE_MISMATCH", cause: error }); return actual; }
export async function executeSyntheticMigrationCheckpoint(client, { migrationName, schemaSql, objectSql, failureSql = "SELECT 1 / 0" } = {}) {
  if (!/^phase3a_recovery_r[12]_[a-z0-9_]+$/.test(String(migrationName || ""))) throw new Error("Synthetic migration identity is not Recovery scoped");
  if (!client || typeof client.query !== "function") throw new Error("A PostgreSQL client is required");
  await client.query("BEGIN");
  try {
    await client.query(schemaSql);
    await client.query(objectSql);
    await client.query("INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ($1) ON CONFLICT (migration_name) DO NOTHING", [migrationName]);
    await client.query(failureSql);
    throw new Error("Synthetic migration failure did not occur");
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch (rollbackError) { throw Object.assign(new Error("Synthetic migration rollback failed"), { code: rollbackError.code || null, cause: rollbackError }); }
    throw error;
  }
}
export function createMigrationExecutor(config = {}) {
  const target = targetFromConfig(config);
  return async function executeMigrations() {
    const purpose = config.purpose || "A1_UPGRADE";
    if (purpose === "A1_UPGRADE") validateMigrationAuthorization({ purpose, authorized: config.authorized, target, rows: [] });
    assertNoAmbientDatabaseUrl();
    validateTargetIdentity(target);
    verifyImageDigest(config.observedImageDigest);
    const allRows = await verifyManifest(config.repositoryRoot || process.cwd());
    const rows = config.phase === "baseline" ? allRows.filter((row) => row.phase === "baseline") : config.phase === "upgrade" ? allRows.filter((row) => row.phase === "upgrade") : allRows;
    validateMigrationAuthorization({ purpose, authorized: config.authorized, capability: config.authorizationCapability, target, rows });
    if (config.serverVersion && !/^17\./.test(String(config.serverVersion))) throw new Error("Unexpected PostgreSQL server version");
    if (!config.connectionString) throw new Error("Explicit disposable connection configuration is required");
    const pool = config.pool || new Pool({ connectionString: config.connectionString, max: 1 });
    const evidence = { target: { ...target, connectionString: "[REDACTED]" }, migrations: [], failures: [] };
    const client = await pool.connect();
    try {
      const identity = await client.query("SELECT current_database() AS database, current_user AS role, version() AS version, inet_server_addr() AS address, inet_server_port() AS port");
      if (identity.rows[0]?.database !== target.database || String(identity.rows[0]?.port) !== String(config.serverPort || 5432)) throw new Error("Disposable database identity mismatch");
      if (!/^PostgreSQL 17\./i.test(String(identity.rows[0]?.version || ""))) throw new Error("Unexpected PostgreSQL server version");
      const lock = await client.query("SELECT pg_try_advisory_lock($1) AS acquired", [LOCK_KEY]);
      if (!lock.rows[0]?.acquired) throw new Error("Migration advisory lock unavailable");
      try {
        const ledger = await client.query("SELECT to_regclass('public.eazinvoice_migrations') AS relation");
        const ledgerExists = Boolean(ledger.rows[0]?.relation);
        const firstName = path.basename(rows[0].file, ".sql");
        if (!ledgerExists && !(config.phase === "baseline" && firstName === "001_postgres_foundation")) throw new Error("Migration ledger is missing before baseline initialization");
        const allowed = new Set(allRows.map((row) => path.basename(row.file, ".sql")));
        const history = ledgerExists ? await client.query("SELECT migration_name FROM public.eazinvoice_migrations ORDER BY id") : { rows: [] };
        const unexpected = history.rows.map((row) => row.migration_name).filter((name) => !allowed.has(name));
        if (unexpected.length) throw new Error(`Unexpected migration history: ${unexpected.join(", ")}`);
        for (const row of rows) {
          const sql = await loadVerifiedMigration(row);
          const ledgerName = LEDGER_NAME_OVERRIDES[path.basename(row.file, ".sql")] || path.basename(row.file, ".sql");
          const currentLedgerExists = row.file === rows[0].file && !ledgerExists ? false : true;
          const existing = currentLedgerExists ? await client.query("SELECT 1 FROM public.eazinvoice_migrations WHERE migration_name=$1", [ledgerName]) : { rowCount: 0 };
          if (existing.rowCount) { evidence.migrations.push({ file: row.file, status: "ALREADY_APPLIED" }); continue; }
          try {
            if (!explicitTransaction(sql)) await client.query("BEGIN");
            await client.query(sql);
            if (!explicitTransaction(sql)) await client.query("COMMIT");
            const verified = await client.query("SELECT 1 FROM public.eazinvoice_migrations WHERE migration_name=$1", [ledgerName]);
            if (verified.rowCount !== 1) throw new Error(`Migration ledger verification failed: ${row.file}`);
            evidence.migrations.push({ file: row.file, status: "APPLIED" });
            if (typeof config.afterMigration === "function") await config.afterMigration(row);
          } catch (error) {
            try { await client.query("ROLLBACK"); } catch {}
            evidence.failures.push({ file: row.file, sqlstate: error.code || null, message: error.message });
            throw error;
          }
        }
      } finally { await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]); }
    } finally { client.release(); if (!config.pool) await pool.end(); }
    return evidence;
  };
  executeMigrations.executeSyntheticCheckpoint = async ({ migrationName, schemaSql, objectSql, failureSql = "SELECT 1 / 0" } = {}) => {
    const syntheticRows = (await verifyManifest(config.repositoryRoot || process.cwd())).filter((row) => row.phase === "baseline");
    validateMigrationAuthorization({ purpose: config.purpose || "A1_UPGRADE", authorized: config.authorized, capability: config.authorizationCapability, target, rows: syntheticRows });
    const client = await pool.connect();
    try { await executeSyntheticMigrationCheckpoint(client, { migrationName, schemaSql, objectSql, failureSql }); }
    finally { client.release(); }
  };
  return executeMigrations;
}
