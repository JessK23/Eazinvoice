import fs from "node:fs";
import { Client } from "pg";

const env = Object.fromEntries(fs.readFileSync(".env", "utf8").split(/\r?\n/).flatMap((line) => {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  return match ? [[match[1], match[2].replace(/^['"]|['"]$/g, "")]] : [];
}));
const client = new Client({ connectionString: env.DATABASE_URL });
await client.connect();
const queries = [
  "select current_database() as db,current_user as usr,version() as version",
  "select rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls,rolconnlimit from pg_roles where rolname in ('eazinvoice_tenant_runtime','eazinvoice_tenant_broker') order by rolname",
  "select member.rolname as member,parent.rolname as parent from pg_auth_members m join pg_roles member on member.oid=m.member join pg_roles parent on parent.oid=m.roleid where member.rolname in ('eazinvoice_tenant_runtime','eazinvoice_tenant_broker') or parent.rolname in ('eazinvoice_tenant_runtime','eazinvoice_tenant_broker')",
  "select datname,datacl from pg_database where datname in ('eazinvoice','eazinvoice_kyc_test','eazinvoice_kyc_rls_rehearsal') order by datname",
];
const results = [];
for (const query of queries) results.push((await client.query(query)).rows);
await client.end();
console.log(JSON.stringify(results, null, 2));
