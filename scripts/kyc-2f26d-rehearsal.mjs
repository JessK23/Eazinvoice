import fs from "node:fs";
import { Pool } from "pg";

const target = "eazinvoice_kyc_rls_rehearsal";
const env = Object.fromEntries(fs.readFileSync(".env", "utf8").split(/\r?\n/).flatMap((line) => {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  return match ? [[match[1], match[2].replace(/^['"]|['"]$/g, "")]] : [];
}));
const source = new URL(env.DATABASE_URL);
if (!["localhost", "127.0.0.1", "::1"].includes(source.hostname) || source.pathname === `/${target}` || source.pathname === "/eazinvoice_kyc_test") throw new Error("Unsafe or ambiguous source database");
const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
const admin = new Pool({ connectionString: env.DATABASE_URL, max: 1 });
const migrations = [
  "001_postgres_foundation.sql", "003_core_business_tables.sql", "004_preserve_duplicate_user_emails.sql",
  "005_business_workspace_tables.sql", "006_business_audit_events.sql", "006_compliance_engine_foundation.sql",
  "011_identity_membership_tenant_hardening.sql", "012_canonical_business_identity.sql",
  "022_production_data_integrity_rls.sql", "025_accounting_authority_alignment.sql"
];
try {
  const existing = await admin.query("select datname from pg_database where datname=$1", [target]);
  if (existing.rowCount) throw new Error(`Refusing to reuse existing database ${target}`);
  const roles = await admin.query("select rolname from pg_roles where rolname in ('eazinvoice_tenant_runtime','eazinvoice_tenant_broker') order by rolname");
  await admin.query(`create database ${quote(target)}`);
  const targetUrl = new URL(env.DATABASE_URL); targetUrl.pathname = `/${target}`;
  const rehearsal = new Pool({ connectionString: targetUrl.toString(), max: 1 });
  try {
    const results = [];
    for (const file of migrations) {
      await rehearsal.query(fs.readFileSync(`database/migrations/${file}`, "utf8"));
      results.push({ file, status: "PASS" });
    }
    const checks = await rehearsal.query(`select current_database() as database,
      (select count(*)::int from eazinvoice_migrations) as migration_count,
      (select count(*)::int from pg_policies where schemaname='public') as policy_count,
      (select count(*)::int from pg_class where relnamespace='public'::regnamespace and relrowsecurity) as rls_table_count,
      (select count(*)::int from pg_class where relnamespace='public'::regnamespace and relforcerowsecurity) as force_rls_table_count`);
    console.log(JSON.stringify({ status: "PARTIAL", database: target, results, existingRequiredRoles: roles.rows, checks: checks.rows[0], stoppedBefore: "032_tenant_authorization_isolated_candidate.sql", reason: "032 creates unauthorized PostgreSQL roles and changes grants" }, null, 2));
  } finally { await rehearsal.end(); }
} finally { await admin.end(); }
