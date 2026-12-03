import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { KYC_ACCEPTANCE_MIGRATIONS } from "./kyc-acceptance-migration-manifest.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const protectedPorts = new Set(["5432", "55441", "55482"]);
const requiredConfirmation = "I_UNDERSTAND_DISPOSABLE_KYC";
const requiredTarget = "kyc-acceptance-8";

function required(name) {
  const value = String(process.env[name] || "").trim();
  if (!value) throw new Error(`Missing explicit ${name}`);
  return value;
}

function targetFromEnvironment() {
  const target = {
    host: required("KYC_ACCEPTANCE_HOST"),
    port: required("KYC_ACCEPTANCE_PORT"),
    database: required("KYC_ACCEPTANCE_DATABASE"),
    adminUser: required("KYC_ACCEPTANCE_ADMIN_USER"),
    adminPassword: required("KYC_ACCEPTANCE_ADMIN_PASSWORD"),
    writerUser: required("KYC_ACCEPTANCE_WRITER_USER"),
    writerPassword: required("KYC_ACCEPTANCE_WRITER_PASSWORD"),
    tenantUser: required("KYC_ACCEPTANCE_TENANT_USER"),
    tenantPassword: required("KYC_ACCEPTANCE_TENANT_PASSWORD"),
    confirmation: required("KYC_ACCEPTANCE_CONFIRM"),
    targetId: required("KYC_ACCEPTANCE_TARGET"),
  };
  if (target.confirmation !== requiredConfirmation) throw new Error("Disposable KYC confirmation is invalid");
  if (target.targetId !== requiredTarget) throw new Error("Unexpected KYC acceptance target");
  if (target.host !== "127.0.0.1") throw new Error("KYC acceptance must use 127.0.0.1");
  if (target.port !== "55490" || target.database !== "eazinvoice_kyc_acceptance_8") throw new Error("KYC acceptance target identity is incorrect");
  if (protectedPorts.has(target.port)) throw new Error("Protected PostgreSQL port is forbidden");
  if (/render|production|prod|staging|localhost|DATABASE_URL/i.test(`${target.database} ${target.adminUser} ${target.writerUser} ${target.tenantUser}`)) throw new Error("Production-like KYC target is forbidden");
  if (target.writerUser !== "eazinvoice_kyc_writer") throw new Error("Unexpected KYC writer role");
  if (target.tenantUser !== "eazinvoice_tenant_runtime") throw new Error("Unexpected KYC tenant role");
  if (process.env.DATABASE_URL) throw new Error("Ambient DATABASE_URL is forbidden");
  return target;
}

export function buildKycConnectionConfigs(target) {
  if (!target?.host || !target?.port || !target?.database) throw new Error("KYC target identity is required");
  return {
    admin: { host: target.host, port: Number(target.port), database: target.database, user: target.adminUser, password: target.adminPassword, max: 1 },
    writer: { host: target.host, port: Number(target.port), database: target.database, user: target.writerUser, password: target.writerPassword, max: 1 },
    tenant: { host: target.host, port: Number(target.port), database: target.database, user: target.tenantUser, password: target.tenantPassword, max: 1 },
  };
}

function sqlLiteral(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

export async function provisionDisposableRolePasswords(adminPool, target) {
  if (!adminPool || typeof adminPool.query !== "function") throw new Error("Disposable role provisioning requires the administrator pool");
  const roles = await adminPool.query("SELECT rolname FROM pg_roles WHERE rolname IN ('eazinvoice_kyc_writer','eazinvoice_tenant_runtime') ORDER BY rolname");
  const found = new Set(roles.rows.map((row) => row.rolname));
  for (const role of [target.writerUser, target.tenantUser]) {
    if (!found.has(role)) throw new Error(`Required disposable role was not created: ${role}`);
  }
  // Keep role names fixed. PostgreSQL utility statements do not consistently
  // accept extended-query parameters for passwords, so escape only as a SQL
  // literal; the password is never logged or used as an identifier.
  await adminPool.query(`ALTER ROLE eazinvoice_kyc_writer PASSWORD ${sqlLiteral(target.writerPassword)}`);
  await adminPool.query(`ALTER ROLE eazinvoice_tenant_runtime PASSWORD ${sqlLiteral(target.tenantPassword)}`);
}

export async function provisionDisposableKycAuthority(adminPool) {
  const result = await adminPool.query("SELECT 1 FROM pg_roles WHERE rolname = 'eazinvoice_kyc_authority'");
  if (result.rowCount !== 0) throw new Error("Unexpected pre-existing KYC authority role on fresh target");
  await adminPool.query("CREATE ROLE eazinvoice_kyc_authority NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION");
  const attributes = await adminPool.query("SELECT rolcanlogin, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolinherit, rolreplication FROM pg_roles WHERE rolname = 'eazinvoice_kyc_authority'");
  const role = attributes.rows[0];
  if (!role || role.rolcanlogin || role.rolsuper || role.rolbypassrls || role.rolcreatedb || role.rolcreaterole || role.rolinherit || role.rolreplication) throw new Error("Provisioned KYC authority role has unsafe attributes");
}

export async function readMigrationLedgerState(adminPool) {
  const relation = await adminPool.query("SELECT to_regclass('public.eazinvoice_migrations') AS relation");
  if (!relation.rows[0]?.relation) return { exists: false, count: 0 };
  const count = await adminPool.query("SELECT count(*)::int AS count FROM public.eazinvoice_migrations");
  return { exists: true, count: Number(count.rows[0]?.count || 0) };
}

export function stripInitialUtf8Bom(sql) {
  return String(sql).replace(/^\uFEFF/, "");
}

export function hasExplicitTransaction(sql) {
  return /\bBEGIN\s*;/i.test(sql) && /\bCOMMIT\s*;/i.test(sql);
}

export function extractMigrationLedgerName(sql) {
  const withoutComments = String(sql).replace(/\/\*[\s\S]*?\*\//g, "").replace(/--[^\r\n]*/g, "");
  const statements = [...withoutComments.matchAll(/INSERT\s+INTO\s+(?:(?:public)\s*\.\s*)?eazinvoice_migrations\b[\s\S]*?(?:;|$)/ig)];
  const names = statements.map((match) => match[0].match(/\bVALUES\s*\(\s*'([^']+)'/i)?.[1]).filter(Boolean);
  if (names.length !== 1) return null;
  return names[0];
}

export async function executeMigrationPlan(adminPool, migrationFiles, readFileImpl = readFile) {
  if (!adminPool || typeof adminPool.connect !== "function") throw new Error("Migration execution requires the administrator pool");
  for (const file of migrationFiles) {
    const sql = stripInitialUtf8Bom(await readFileImpl(file, "utf8"));
    const client = await adminPool.connect();
    let committed = false;
    try {
      if (!hasExplicitTransaction(sql)) await client.query("BEGIN");
      await client.query(sql);
      if (!hasExplicitTransaction(sql)) {
        await client.query("COMMIT");
      }
      committed = true;
      const ledgerName = extractMigrationLedgerName(sql);
      if (!ledgerName) throw new Error(`Migration has no recognized ledger record: ${path.basename(file)}`);
      const result = await client.query("SELECT 1 FROM public.eazinvoice_migrations WHERE migration_name = $1", [ledgerName]);
      if (result.rowCount !== 1) throw Object.assign(new Error(`Migration ledger verification failed: ${ledgerName}`), { code: "MIGRATION_LEDGER_MISSING" });
    } catch (error) {
      if (!committed && !hasExplicitTransaction(sql)) {
        try { await client.query("ROLLBACK"); } catch { /* preserve migration error */ }
      }
      throw error;
    } finally { client.release(); }
  }
}

export async function buildKycAcceptancePlan({ repositoryRoot = root } = {}) {
  const manifest = JSON.parse(await readFile(path.join(repositoryRoot, "database", "migration-manifest-026-034.json"), "utf8"));
  const migrations = KYC_ACCEPTANCE_MIGRATIONS.map(([file]) => file);
  if (JSON.stringify(migrations.slice(0, -1)) !== JSON.stringify(manifest.migrations)) throw new Error("Acceptance migration manifest does not match authoritative migration order");
  if (migrations.at(-1) !== "052_trusted_kyc_decision_authority_candidate.sql") throw new Error("Candidate 052 is not last in the acceptance chain");
  if (migrations.some((name) => /^(050|051)_/.test(name))) throw new Error("Unapproved candidate migration included");
  const entries = KYC_ACCEPTANCE_MIGRATIONS.map(([file, ledgerName]) => ({ file, ledgerName }));
  for (const entry of entries) {
    const sql = stripInitialUtf8Bom(await readFile(path.join(repositoryRoot, "database", "migrations", entry.file), "utf8"));
    if (extractMigrationLedgerName(sql) !== entry.ledgerName) throw new Error(`Acceptance ledger mismatch: ${entry.file}`);
  }
  return {
    migrationFiles: entries.map(({ file }) => path.join(repositoryRoot, "database", "migrations", file)),
    migrationEntries: entries,
    excludedCandidates: ["050_capability_bound_rls_remediation_candidate.sql", "051_company_entitlement_authority_candidate.sql"],
    cases: Array.from({ length: 20 }, (_, index) => `KYC-${String(index + 1).padStart(2, "0")}`),
  };
}

export const KYC_ASSERTION_CATALOG = Object.freeze([
  ["KYC-01", "Migration 052 applies after migrations 001-044"],
  ["KYC-02", "Trusted writer role exists with intended privileges"],
  ["KYC-03", "Trusted writer is NOSUPERUSER and NOBYPASSRLS"],
  ["KYC-04", "Tenant runtime cannot assume or impersonate writer"],
  ["KYC-05", "Tenant runtime cannot mutate authoritative decisions"],
  ["KYC-06", "Writer cannot access unrelated accounting records"],
  ["KYC-07", "Writer cannot issue tenant capabilities"],
  ["KYC-08", "Writer cannot access signing secrets"],
  ["KYC-09", "FORCE RLS protects KYC tables"],
  ["KYC-10", "Cross-company KYC operations are denied"],
  ["KYC-11", "Case/company/subject mismatches are rejected"],
  ["KYC-12", "Historical decisions are append-only"],
  ["KYC-13", "Approval, rejection and revocation update one effective pointer"],
  ["KYC-14", "Identical decision retries are idempotent"],
  ["KYC-15", "Conflicting duplicate decisions fail"],
  ["KYC-16", "Rollback preserves prior effective state"],
  ["KYC-17", "Concurrent decisions serialize consistently"],
  ["KYC-18", "Reader observes committed decisions only"],
  ["KYC-19", "Revocation removes entitlement eligibility"],
  ["KYC-20", "Missing trusted reader fails closed"],
]);

// The first executable slice deliberately keeps fixture SQL separate from
// migration SQL. It is run only after a disposable target has passed the
// runner preflight and uses IDs that cannot collide with application data.
export const KYC_EXECUTABLE_SLICE = Object.freeze([
  ["KYC-01", "Migration 052 applies after migrations 001-044"],
  ["KYC-02", "Writer has no direct KYC decision-table write privileges"],
  ["KYC-03", "Authorized writer commits through the guarded function"],
  ["KYC-04", "Tenant runtime cannot invoke the guarded function"],
  ["KYC-05", "FORCE RLS remains enabled on KYC tables"],
  ["KYC-06", "Cross-company and case/company/subject mismatches are rejected"],
  ["KYC-07", "Approval followed by revocation preserves immutable history and pointer"],
  ["KYC-08", "Failed transaction preserves the previous committed state"],
]);

export const KYC_FIXTURE_SQL = Object.freeze([
  `INSERT INTO public.kyc_verification_cases
   (id, user_id, business_id, subscriber_type, state, current_verification_state)
   VALUES ('fixture-kyc-case-a', 'fixture-kyc-user-a', 'fixture-kyc-company-a', 'business', 'pending_review', 'pending_review'),
          ('fixture-kyc-case-b', 'fixture-kyc-user-b', 'fixture-kyc-company-b', 'business', 'pending_review', 'pending_review')
   ON CONFLICT (id) DO NOTHING`,
  `INSERT INTO public.kyc_consents
   (id, case_id, user_id, business_id, provider, purpose, version, granted_at, evidence_ref)
   VALUES ('fixture-kyc-consent-a', 'fixture-kyc-case-a', 'fixture-kyc-user-a', 'fixture-kyc-company-a', 'offline-fixture', 'verification', '1', now(), 'fixture-evidence-a')
   ON CONFLICT (id) DO NOTHING`,
  `INSERT INTO public.kyc_evidence
   (id, case_id, user_id, business_id, provider, evidence_type, evidence_hash, retention_deadline)
   VALUES ('fixture-kyc-evidence-a', 'fixture-kyc-case-a', 'fixture-kyc-user-a', 'fixture-kyc-company-a', 'offline-fixture', 'business-record', 'fixture-hash-a', now() + interval '1 day')
   ON CONFLICT (id) DO NOTHING`,
]);

export function buildKycFixturePlan() {
  return {
    sql: [...KYC_FIXTURE_SQL],
    identities: {
      companyA: "fixture-kyc-company-a",
      companyB: "fixture-kyc-company-b",
      subjectA: "fixture-kyc-user-a",
      subjectB: "fixture-kyc-user-b",
      caseA: "fixture-kyc-case-a",
      caseB: "fixture-kyc-case-b",
    },
  };
}

export async function executeKycSecuritySlice({ adminPool, writerPool, tenantPool, fixturePlan = buildKycFixturePlan() } = {}) {
  if (!adminPool || !writerPool || !tenantPool) throw new Error("KYC acceptance requires separate admin, writer and tenant pools");
  const results = [];
  const record = async (id, description, fn) => {
    try { await fn(); results.push({ id, description, status: "PASS", sqlstate: null }); }
    catch (error) { results.push({ id, description, status: "FAIL", sqlstate: error.code || null, error: error.message }); }
  };
  await adminPool.query("BEGIN");
  try {
    for (const sql of fixturePlan.sql) await adminPool.query(sql);
    await adminPool.query("COMMIT");
  } catch (error) {
    try { await adminPool.query("ROLLBACK"); } catch { /* preserve original failure */ }
    throw error;
  }
  try {
    await record("KYC-01", "Migration 052 applies after migrations 001-044", async () => {
      const ledger = await readMigrationLedgerState(adminPool);
      if (!ledger.exists) throw Object.assign(new Error("Migration chain did not create public.eazinvoice_migrations"), { code: "42P01" });
      const r = await adminPool.query("SELECT 1 FROM public.eazinvoice_migrations WHERE migration_name = $1", ["052_trusted_kyc_decision_authority_candidate"]);
      if (r.rowCount !== 1) throw new Error("migration 052 ledger record is missing");
    });
    await record("KYC-02", "Writer has no direct KYC decision-table write privileges", async () => {
      const r = await adminPool.query("SELECT has_table_privilege('eazinvoice_kyc_writer', 'public.kyc_decisions', 'INSERT,UPDATE,DELETE') AS writable");
      if (r.rows[0]?.writable) throw Object.assign(new Error("writer has direct decision-table write privilege"), { code: "42501" });
    });
    await record("KYC-03", "Authorized writer commits through the guarded function", async () => {
      const r = await writerPool.query("SELECT * FROM public.eazinvoice_commit_kyc_decision($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now())", ["fixture-kyc-decision-a", "fixture-kyc-case-a", "fixture-kyc-company-a", "fixture-kyc-user-a", "approved", "fixture-review", null, "manual_review", "manual_reviewer", "fixture-reviewer", null, null, null]);
      if (r.rowCount !== 1) throw new Error("guarded function did not return a decision");
    });
    await record("KYC-04", "Tenant runtime cannot invoke the guarded function", async () => {
      try { await tenantPool.query("SELECT public.eazinvoice_commit_kyc_decision($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now())", ["fixture-tenant-decision", "fixture-kyc-case-a", "fixture-kyc-company-a", "fixture-kyc-user-a", "approved", "x", null, "manual_review", "manual_reviewer", "fixture-user", null, null, null]); throw new Error("tenant invocation unexpectedly succeeded"); }
      catch (error) { if (!error.code || !["42501", "42883"].includes(error.code)) throw error; }
    });
    await record("KYC-05", "FORCE RLS remains enabled on KYC tables", async () => {
      const r = await adminPool.query("SELECT relname, relforcerowsecurity FROM pg_class WHERE relname IN ('kyc_verification_cases','kyc_decisions','kyc_effective_decisions')");
      if (r.rows.length !== 3 || r.rows.some((row) => row.relforcerowsecurity !== true)) throw new Error("FORCE RLS missing");
    });
    await record("KYC-06", "Cross-company and case/company/subject mismatches are rejected", async () => {
      await assertRejected(writerPool, ["fixture-bad-decision", "fixture-kyc-case-a", "fixture-kyc-company-b", "fixture-kyc-user-a", "approved", "x", null, "manual_review", "manual_reviewer", "fixture-reviewer", null, null, null]);
    });
    await record("KYC-07", "Approval followed by revocation preserves immutable history and pointer", async () => {
      await writerPool.query("SELECT * FROM public.eazinvoice_commit_kyc_decision($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now())", ["fixture-kyc-decision-revoked", "fixture-kyc-case-a", "fixture-kyc-company-a", "fixture-kyc-user-a", "revoked", "fixture-revocation", "fixture-kyc-decision-a", "manual_review", "manual_reviewer", "fixture-reviewer", null, null, null]);
      const r = await adminPool.query("SELECT count(*)::int AS decisions, (SELECT decision FROM public.kyc_decisions d JOIN public.kyc_effective_decisions e ON e.decision_id=d.id WHERE e.case_id=$1) AS effective FROM public.kyc_decisions WHERE case_id=$1", ["fixture-kyc-case-a"]);
      if (r.rows[0]?.decisions < 2 || r.rows[0]?.effective !== "revoked") throw new Error("immutable history or effective pointer invalid");
    });
    await record("KYC-08", "Failed transaction preserves the previous committed state", async () => {
      const before = await adminPool.query("SELECT decision_id FROM public.kyc_effective_decisions WHERE case_id=$1", ["fixture-kyc-case-a"]);
      await writerPool.query("BEGIN");
      try { await assertRejected(writerPool, ["fixture-rollback", "fixture-kyc-case-a", "fixture-kyc-company-b", "fixture-kyc-user-a", "approved", "x", null, "manual_review", "manual_reviewer", "fixture-reviewer", null, null, null]); } finally { await writerPool.query("ROLLBACK"); }
      const after = await adminPool.query("SELECT decision_id FROM public.kyc_effective_decisions WHERE case_id=$1", ["fixture-kyc-case-a"]);
      if ((after.rows[0]?.decision_id || null) !== (before.rows[0]?.decision_id || null)) throw new Error("rollback changed effective decision state");
    });
  } finally { /* assertion transactions are owned by their individual checks */ }
  return results;
}

async function assertRejected(pool, values) {
  try { await pool.query("SELECT * FROM public.eazinvoice_commit_kyc_decision($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now())", values); throw new Error("operation unexpectedly succeeded"); }
  catch (error) { if (!error.code) throw error; }
}

export function createKycAssertionReport({ available = false } = {}) {
  return KYC_ASSERTION_CATALOG.map(([id, description]) => ({
    id,
    description,
    status: available ? "NOT_RUN" : "BLOCKED",
    expected: "Security assertion passes with verified PostgreSQL evidence",
    observed: available ? "Not executed" : "Disposable PostgreSQL fixture and explicit execution are required",
    sqlstate: null,
  }));
}

export function evaluateKycAssertionResults(assertions) {
  if (!Array.isArray(assertions) || assertions.length !== KYC_EXECUTABLE_SLICE.length) {
    return { status: "BLOCKED", exitCode: 1, reason: "Required executable assertions are missing or incomplete" };
  }
  const failed = assertions.filter((entry) => entry?.status !== "PASS");
  if (failed.length > 0) return { status: "FAIL", exitCode: 1, reason: `${failed.length} executable assertion(s) failed` };
  return { status: "PASS", exitCode: 0, reason: "All executable assertions passed" };
}

async function main() {
  const target = targetFromEnvironment();
  const plan = await buildKycAcceptancePlan();
  if (process.argv.includes("--plan")) {
    console.log(JSON.stringify({ status: "PLAN_ONLY", target: {
      host: target.host, port: target.port, database: target.database,
      adminUser: target.adminUser, writerUser: target.writerUser, tenantUser: target.tenantUser,
      adminPassword: "[REDACTED]", writerPassword: "[REDACTED]", tenantPassword: "[REDACTED]",
      confirmation: "[REDACTED]",
    }, ...plan }, null, 2));
    return;
  }
  if (!process.argv.includes("--execute")) throw new Error("Refusing execution without --execute; use --plan for inspection");
  const { Pool } = await import("pg");
  const pools = buildKycConnectionConfigs(target);
  // Only the administrator exists before the migration chain runs.
  const adminPool = new Pool(pools.admin);
  let writerPool;
  let tenantPool;
  try {
    let identity;
    try {
      identity = await adminPool.query("SELECT current_database() AS database, current_user AS role, inet_server_addr()::text AS address, inet_server_port() AS port, version() AS version");
    } catch (error) {
      const diagnostic = new Error("Database identity query failed", { cause: error });
      diagnostic.code = error.code || "UNKNOWN";
      throw diagnostic;
    }
    const actual = identity.rows[0] || {};
    const expectedInternalPort = 5432;
    const versionIs17 = /^PostgreSQL 17(?:\.|$)/.test(String(actual.version || ""));
    const identityChecks = {
      database: { expected: target.database, actual: actual.database || null, pass: actual.database === target.database },
      role: { expected: target.adminUser, actual: actual.role || null, pass: actual.role === target.adminUser },
      internalPort: { expected: expectedInternalPort, actual: actual.port ?? null, pass: Number(actual.port) === expectedInternalPort },
      versionMajor: { expected: "17", actual: String(actual.version || "").split(" ")[1] || null, pass: versionIs17 },
    };
    if (Object.values(identityChecks).some((check) => !check.pass)) {
      const diagnostic = new Error("Database identity verification failed");
      diagnostic.code = "IDENTITY_MISMATCH";
      diagnostic.details = { hostTarget: target.host, hostPortTarget: Number(target.port), identityChecks };
      throw diagnostic;
    }
    const ledger = await readMigrationLedgerState(adminPool);
    const existing = { rows: [{ count: ledger.count }] };
    const userTables = await adminPool.query("SELECT count(*)::int AS count FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p') AND n.nspname NOT IN ('pg_catalog','information_schema') AND c.relname <> 'eazinvoice_migrations'");
    if (Number(existing.rows[0]?.count || 0) > 0 || Number(userTables.rows[0]?.count || 0) > 0) throw new Error("Target contains existing application objects; refusing reuse");
    await provisionDisposableKycAuthority(adminPool);
    await executeMigrationPlan(adminPool, plan.migrationFiles);
    await provisionDisposableRolePasswords(adminPool, target);
    writerPool = new Pool(pools.writer);
    tenantPool = new Pool(pools.tenant);
    const assertions = await executeKycSecuritySlice({ adminPool, writerPool, tenantPool });
    const outcome = evaluateKycAssertionResults(assertions);
    console.log(JSON.stringify({ status: outcome.status, assertions, summary: outcome.reason }, null, 2));
    if (outcome.exitCode !== 0) process.exitCode = outcome.exitCode;
  } finally { await Promise.all([adminPool.end(), writerPool?.end(), tenantPool?.end()].filter(Boolean)); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch((error) => { console.error(JSON.stringify({ status: "BLOCKED", error: error.message, sqlstate: error.code || null, details: error.details || null })); process.exitCode = 1; });
