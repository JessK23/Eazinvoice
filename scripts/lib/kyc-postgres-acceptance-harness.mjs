import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { createKycPersistenceService } from "../../apps/api/src/kyc-persistence-service.js";
import { createKycAuthorizationAdapter } from "../../apps/api/src/kyc-authorization-adapter.js";

const redact = (value) => String(value?.message || value || "").replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]");

export async function createKycAcceptanceHarness({ prefix = "eazinvoice-kyc-canonical", authenticIdentity = false, testCheckpoint = null } = {}) {
  const localMode = process.argv.includes("--database-mode=local-postgres");
  if (localMode) return createLocalPostgresHarness({ authenticIdentity, testCheckpoint });
  const name = `${prefix}-${Date.now()}`;
  const password = `KycCanonical_${crypto.randomBytes(12).toString("hex")}`;
  const rolePassword = `Runtime_${crypto.randomBytes(12).toString("hex")}`;
  const port = 55800 + Math.floor(Math.random() * 150);
  const docker = (args) => execFileSync("docker", args, { encoding: "utf8", stdio: "pipe" });
  let admin;
  let runtime;
  let closed = false;

  try {
    docker(["run", "--name", name, "-p", `127.0.0.1:${port}:5432`, "-e", `POSTGRES_PASSWORD=${password}`, "-e", "POSTGRES_DB=kyc2c", "-d", "postgres:17"]);
    admin = new Pool({ host: "127.0.0.1", port, database: "kyc2c", user: "postgres", password });
    for (let attempt = 0; attempt < 30; attempt += 1) {
      try { await admin.query("SELECT 1"); break; } catch (error) { if (attempt === 29) throw error; await new Promise((resolve) => setTimeout(resolve, 300)); }
    }
    docker(["cp", "database/fixtures/kyc-2c-postgres.sql", `${name}:/tmp/kyc.sql`]);
    if (authenticIdentity) {
      for (const migration of ["001_postgres_foundation.sql", "003_core_business_tables.sql", "004_preserve_duplicate_user_emails.sql", "005_business_workspace_tables.sql", "006_business_audit_events.sql", "006_compliance_engine_foundation.sql", "011_identity_membership_tenant_hardening.sql", "012_canonical_business_identity.sql"]) {
        docker(["cp", `database/migrations/${migration}`, `${name}:/tmp/${migration}`]);
        docker(["exec", "-e", `PGPASSWORD=${password}`, name, "psql", "-U", "postgres", "-d", "kyc2c", "-v", "ON_ERROR_STOP=1", "-f", `/tmp/${migration}`]);
      }
    }
    docker(["exec", "-e", `PGPASSWORD=${password}`, name, "psql", "-U", "postgres", "-d", "kyc2c", "-v", "ON_ERROR_STOP=1", "-f", "/tmp/kyc.sql"]);
    await admin.query(`CREATE ROLE kyc_runtime LOGIN PASSWORD '${rolePassword}'; GRANT USAGE ON SCHEMA public TO kyc_runtime; GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA public TO kyc_runtime; GRANT UPDATE ON kyc_consents, kyc_verification_cases, kyc_evidence TO kyc_runtime; INSERT INTO kyc_verification_cases(id,user_id,business_id,subscriber_type) VALUES ('case-a','user-a','biz-a','individual'),('case-b','user-b','biz-b','individual')`);
    runtime = new Pool({ host: "127.0.0.1", port, database: "kyc2c", user: "kyc_runtime", password: rolePassword, max: 4 });
    const service = createKycPersistenceService({ pool: runtime, testCheckpoint });
    const context = (userId, businessId) => ({ source: "server-authorized", userId, businessId });
    return {
      name,
      target: Object.freeze({ host: "127.0.0.1", port, database: "kyc2c", runtimeUser: "kyc_runtime", brokerUser: "kyc_broker", clusterId: name }),
      admin,
      runtime,
      service,
      identity: authenticIdentity ? createKycAuthorizationAdapter({ query: admin.query.bind(admin) }) : null,
      context,
      async sql(text, values = []) { return admin.query(text, values); },
      async cleanup() {
        if (closed) return;
        closed = true;
        await runtime?.end().catch(() => {});
        await admin?.end().catch(() => {});
        try { docker(["rm", "-f", name]); } catch (error) { throw new Error(`cleanup failed: ${redact(error)}`); }
      },
    };
  } catch (error) {
    await runtime?.end().catch(() => {});
    await admin?.end().catch(() => {});
    try { docker(["rm", "-f", name]); } catch {}
    throw new Error(`KYC harness setup failed: ${redact(error)}`);
  }
}

async function createLocalPostgresHarness({ authenticIdentity, testCheckpoint }) {
  const expectedDatabase = "eazinvoice_kyc_test";
  const expectedRole = "eazinvoice_kyc_runtime";
  const credentialPath = path.join(process.env.LOCALAPPDATA || "C:/Users/Jess/AppData/Local", "EazInvoiceProtectedRecovery", "kyc-2f25b", "local-test-connection.json");
  const credential = JSON.parse(fs.readFileSync(credentialPath, "utf8"));
  if (credential.database !== expectedDatabase || credential.user !== expectedRole || !["localhost", "127.0.0.1", "::1"].includes(credential.host)) throw new Error("Local KYC database identity failed preflight");
  const env = Object.fromEntries(fs.readFileSync(".env", "utf8").split(/\r?\n/).flatMap((line) => { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); return m ? [[m[1], m[2].replace(/^['"]|['"]$/g, "")]] : []; }));
  const source = new URL(env.DATABASE_URL);
  if (!["localhost", "127.0.0.1", "::1"].includes(source.hostname) || source.pathname === `/${expectedDatabase}` || source.hostname.includes("render")) throw new Error("Unsafe local KYC source configuration");
  const target = new URL(env.DATABASE_URL); target.hostname = credential.host; target.port = credential.port; target.pathname = `/${expectedDatabase}`;
  const setup = new Pool({ connectionString: target.toString(), max: 1 });
  const runtime = new Pool({ host: credential.host, port: credential.port, database: expectedDatabase, user: expectedRole, password: credential.password, max: 4 });
  try {
    const role = await setup.query("select rolsuper, rolbypassrls from pg_roles where rolname=$1", [expectedRole]);
    if (!role.rowCount || role.rows[0].rolsuper || role.rows[0].rolbypassrls) throw new Error("Local KYC runtime role privilege preflight failed");
    const rls = await setup.query("select count(*)::int as count from pg_class where relnamespace='public'::regnamespace and relname like 'kyc_%' and relrowsecurity and relforcerowsecurity");
    if (rls.rows[0].count < 6) throw new Error("Local KYC RLS/FORCE RLS preflight failed");
    await setup.query("truncate table kyc_provider_events, kyc_decisions, kyc_evidence, kyc_provider_attempts, kyc_consents, kyc_verification_cases restart identity cascade");
    if (authenticIdentity) await setup.query("delete from eazinvoice_team_members where id like 'tm-%' or accepted_user_id like 'id-%'; delete from eazinvoice_businesses where id like 'biz-%'; delete from eazinvoice_users where id like 'id-%'");
    const service = createKycPersistenceService({ pool: runtime, testCheckpoint });
    const context = (userId, businessId) => ({ source: "server-authorized", userId, businessId });
    return {
      name: expectedDatabase, admin: setup, runtime, service,
      target: Object.freeze({ host: credential.host, port: credential.port, database: expectedDatabase, runtimeUser: expectedRole, brokerUser: "", clusterId: "local-postgres" }),
      identity: authenticIdentity ? createKycAuthorizationAdapter({ query: setup.query.bind(setup) }) : null,
      context,
      async sql(text, values = []) { return setup.query(text, values); },
      async cleanup() { await runtime.end().catch(() => {}); await setup.end().catch(() => {}); },
    };
  } catch (error) { await runtime.end().catch(() => {}); await setup.end().catch(() => {}); throw new Error(`Local KYC harness setup failed: ${redact(error)}`); }
}

export { redact };
