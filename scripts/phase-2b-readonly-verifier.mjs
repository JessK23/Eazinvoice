import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ALLOWED_TARGETS = new Set(["render-staging", "local-development", "automated-test"]);
const READ_ONLY_SQL = Object.freeze({
  identity: "SELECT current_database() AS database_name, session_user, current_user, current_setting('server_version_num')::integer AS server_version_num",
  roles: "SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolreplication, rolcanlogin, rolinherit FROM pg_roles WHERE rolname = ANY($1::name[])",
  memberships: "SELECT member_role.rolname AS member, parent_role.rolname AS parent FROM pg_auth_members m JOIN pg_roles member_role ON member_role.oid = m.member JOIN pg_roles parent_role ON parent_role.oid = m.roleid WHERE member_role.rolname = ANY($1::name[]) OR parent_role.rolname = ANY($1::name[])",
  tables: "SELECT n.nspname AS schema_name, c.relname AS table_name, c.relrowsecurity, c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r','p')",
  policies: "SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check FROM pg_policies WHERE schemaname = 'public'",
  ledger: "SELECT migration_name FROM public.eazinvoice_migrations ORDER BY migration_name",
});

function text(value) { return String(value ?? "").trim(); }

export function redact(value) {
  return String(value ?? "")
    .replace(/(postgres(?:ql)?:\/\/)[^\s/]+:[^\s@]+@/gi, "$1[REDACTED]@")
    .replace(/(password|secret|token|certificate|private[_-]?key)=?[^\s,;]*/gi, "$1=[REDACTED]");
}

export function validatePreflightTarget({ environment, host, port, database, role, tlsMode, ca, allowedDatabase, allowedHost, allowedPort } = {}) {
  if (!ALLOWED_TARGETS.has(text(environment))) throw new Error("Unsupported or missing verification environment.");
  if (environment === "render-production") throw new Error("Production targets are not permitted by this verifier.");
  if (!text(host) || !text(port) || !text(database) || !text(role)) throw new Error("Explicit target identity is required.");
  if (allowedHost && host !== allowedHost) throw new Error("Target host does not match the approved identity.");
  if (allowedPort && String(port) !== String(allowedPort)) throw new Error("Target port does not match the approved identity.");
  if (allowedDatabase && database !== allowedDatabase) throw new Error("Target database does not match the approved identity.");
  if (environment.startsWith("render-")) {
    if (tlsMode !== "verify-full") throw new Error("Render verification requires verify-full TLS.");
    if (!/^-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----$/.test(text(ca))) throw new Error("Render verification requires PEM CA material.");
  }
  return Object.freeze({ environment, host, port: Number(port), database, role, tlsMode: tlsMode || null });
}

export function verifyManifestLedger({ root = process.cwd(), manifestPath = path.join(root, "database/migration-manifest-026-034.json"), ledger = [] } = {}) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const expected = manifest.migrations.map((file) => ({ file, ledgerName: manifest.ledgerNames?.[file] || file.replace(/\.sql$/, "") }));
  const actual = ledger.map((row) => text(row.migration_name));
  const expectedNames = expected.map((row) => row.ledgerName);
  if (new Set(actual).size !== actual.length) throw new Error("Migration ledger contains duplicate entries.");
  if (actual.length !== expectedNames.length || actual.some((name, index) => name !== expectedNames[index])) throw new Error("Migration ledger does not match the approved ordered manifest.");
  return Object.freeze({ expectedCount: expectedNames.length, actualCount: actual.length, manifestSha256: crypto.createHash("sha256").update(fs.readFileSync(manifestPath)).digest("hex").toUpperCase() });
}

function assertIdentity(row, target) {
  if (!row || row.database_name !== target.database || row.session_user !== target.role || row.current_user !== target.role || row.session_user !== row.current_user) throw new Error("Authenticated target identity mismatch.");
  if (Math.floor(Number(row.server_version_num) / 10000) !== 17) throw new Error("PostgreSQL major version is not 17.");
}

async function disposeClient(client) {
  try {
    if (typeof client.destroy === "function") return await client.destroy();
    if (typeof client.end === "function") return await client.end();
  } catch { /* cleanup is reported by the original failure */ }
}

async function queryBounded(client, sql, params, { timeoutMs, signal } = {}) {
  if (signal?.aborted) throw new Error("Verification was cancelled.");
  let timer;
  let onAbort;
  const operation = Promise.resolve().then(() => client.query(sql, params));
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Read-only verification query timed out.")), timeoutMs);
    onAbort = () => reject(new Error("Verification was cancelled."));
    signal?.addEventListener("abort", onAbort, { once: true });
  });
  try { return await Promise.race([operation, timeout]); }
  finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export async function runReadOnlyVerification({ target, client, roleNames, manifestPath, root = process.cwd(), timeoutMs = 15000, signal } = {}) {
  if (!client || typeof client.query !== "function") throw new Error("An injected read-only client is required.");
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) throw new Error("A positive verification timeout is required.");
  const approvedTarget = validatePreflightTarget(target);
  const roles = roleNames || [approvedTarget.role, "eazinvoice_tenant_runtime", "eazinvoice_global_state_service"];
  const evidence = { status: "STARTED", target: { environment: approvedTarget.environment, host: approvedTarget.host, port: approvedTarget.port, database: approvedTarget.database, role: approvedTarget.role }, checks: [] };
  const deadline = Date.now() + timeoutMs;
  const query = (sql, params) => queryBounded(client, sql, params, { timeoutMs: Math.max(1, deadline - Date.now()), signal });
  let transactionStarted = false;
  try { await query("BEGIN READ ONLY"); } catch (error) { await disposeClient(client); throw error; }
  transactionStarted = true;
  try {
    const identity = (await query(READ_ONLY_SQL.identity)).rows?.[0];
    assertIdentity(identity, approvedTarget);
    evidence.checks.push("identity");
    const roleRows = (await query(READ_ONLY_SQL.roles, [roles])).rows || [];
    const membershipRows = (await query(READ_ONLY_SQL.memberships, [roles])).rows || [];
    if (new Set(roleRows.map((row) => row.rolname)).size !== roles.length || roles.some((role) => !roleRows.some((row) => row.rolname === role))) throw new Error("Required verification role is missing.");
    if (roleRows.some((row) => row.rolsuper || row.rolbypassrls || row.rolcreatedb || row.rolcreaterole || row.rolreplication)) throw new Error("Prohibited role attribute detected.");
    if (membershipRows.some((row) => row.member === approvedTarget.role)) throw new Error("Inspection role has an unauthorized membership.");
    evidence.checks.push("roles");
    const tables = (await query(READ_ONLY_SQL.tables)).rows || [];
    const policies = (await query(READ_ONLY_SQL.policies)).rows || [];
    const tenantTables = tables.filter((row) => row.table_name !== "eazinvoice_migrations");
    if (tenantTables.some((row) => row.relrowsecurity !== true || row.relforcerowsecurity !== true)) throw new Error("Required tenant table is missing RLS or FORCE RLS.");
    const ledger = (await query(READ_ONLY_SQL.ledger)).rows || [];
    const migration = verifyManifestLedger({ root, manifestPath, ledger });
    evidence.checks.push("rls", "policies", "migration-ledger");
    evidence.status = "PASS";
    evidence.rlsTableCount = tables.length;
    evidence.policyCount = policies.length;
    evidence.migration = migration;
    await query("ROLLBACK");
    return Object.freeze(evidence);
  } catch (error) {
    if (transactionStarted) {
      try { await query("ROLLBACK"); } catch { await disposeClient(client); }
    }
    throw new Error(redact(error.message));
  }
}

export { READ_ONLY_SQL };
