import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Pool } from "pg";
import { spawnSync } from "node:child_process";

const TEST_DB = "eazinvoice_kyc_test";
const TEST_ROLE = "eazinvoice_kyc_runtime";
const env = Object.fromEntries(fs.readFileSync(".env", "utf8").split(/\r?\n/).flatMap((line) => { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); return m ? [[m[1], m[2].replace(/^['"]|['"]$/g, "")]] : []; }));
const source = new URL(env.DATABASE_URL);
if (!['localhost', '127.0.0.1', '::1'].includes(source.hostname) || source.pathname === `/${TEST_DB}`) throw new Error("Unsafe or ambiguous source database");
const q = (value) => `"${String(value).replaceAll('"', '""')}"`;
const lit = (value) => `'${String(value).replaceAll("'", "''")}'`;
const password = `KycRuntime_${crypto.randomBytes(24).toString("base64url")}`;
const admin = new Pool({ connectionString: env.DATABASE_URL, max: 1 });
const migrationFiles = [
  "001_postgres_foundation.sql", "003_core_business_tables.sql", "004_preserve_duplicate_user_emails.sql",
  "005_business_workspace_tables.sql", "006_business_audit_events.sql", "006_compliance_engine_foundation.sql",
  "011_identity_membership_tenant_hardening.sql", "012_canonical_business_identity.sql"
];
const protectedRoot = path.join(process.env.LOCALAPPDATA || "C:/Users/Jess/AppData/Local", "EazInvoiceProtectedRecovery", "kyc-2f25b");
const credentialPath = path.join(protectedRoot, "local-test-connection.json");
try {
  const existing = await admin.query("select datname from pg_database where datname=$1", [TEST_DB]);
  const role = await admin.query("select rolname from pg_roles where rolname=$1", [TEST_ROLE]);
  if (existing.rowCount || role.rowCount) throw new Error("Proposed test database or role already exists; refusing reuse");
  await admin.query(`create database ${q(TEST_DB)}`);
  await admin.query(`create role ${q(TEST_ROLE)} login password ${lit(password)} nosuperuser nocreatedb nocreaterole noreplication nobypassrls`);
  await admin.query(`grant connect on database ${q(TEST_DB)} to ${q(TEST_ROLE)}`);
  const testUrl = new URL(env.DATABASE_URL); testUrl.pathname = `/${TEST_DB}`;
  const testAdmin = new Pool({ connectionString: testUrl.toString(), max: 1 });
  try {
    for (const file of migrationFiles) await testAdmin.query(fs.readFileSync(path.join("database/migrations", file), "utf8"));
    await testAdmin.query(fs.readFileSync("database/fixtures/kyc-2c-postgres.sql", "utf8"));
    await testAdmin.query(`grant usage on schema public to ${q(TEST_ROLE)}; grant select, insert on all tables in schema public to ${q(TEST_ROLE)}; grant update on kyc_consents, kyc_verification_cases, kyc_evidence to ${q(TEST_ROLE)}`);
    const checks = await testAdmin.query(`select current_database() as database,
      (select rolsuper from pg_roles where rolname=$1) as runtime_superuser,
      (select rolcreatedb from pg_roles where rolname=$1) as runtime_createdb,
      (select rolcreaterole from pg_roles where rolname=$1) as runtime_createrole,
      (select rolbypassrls from pg_roles where rolname=$1) as runtime_bypassrls,
      (select count(*)::int from pg_tables where schemaname='public' and tablename like 'kyc_%') as kyc_table_count`, [TEST_ROLE]);
    fs.mkdirSync(protectedRoot, { recursive: true });
    const account = `${process.env.USERDOMAIN || ""}\\${process.env.USERNAME || ""}`.replace(/^\\+/, "");
    const acl = spawnSync("icacls.exe", [protectedRoot, "/inheritance:r", "/grant:r", `${account}:(OI)(CI)F`], { encoding: "utf8", windowsHide: true });
    if (acl.status !== 0) throw new Error("Unable to restrict credential directory ACL");
    fs.writeFileSync(credentialPath, JSON.stringify({ host: testUrl.hostname, port: testUrl.port || "5432", database: TEST_DB, user: TEST_ROLE, password }, null, 2), { encoding: "utf8" });
    console.log(JSON.stringify({ status:"PASS", database:TEST_DB, role:TEST_ROLE, runtimeChecks:checks.rows[0], credentialPath }));
  } finally { await testAdmin.end(); }
} catch (error) {
  try { await admin.query(`drop role if exists ${q(TEST_ROLE)}`); await admin.query(`drop database if exists ${q(TEST_DB)}`); } catch {}
  throw error;
} finally { await admin.end(); }
