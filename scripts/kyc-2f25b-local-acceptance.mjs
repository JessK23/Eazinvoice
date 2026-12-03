import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const credentialPath = path.join(process.env.LOCALAPPDATA || "C:/Users/Jess/AppData/Local", "EazInvoiceProtectedRecovery", "kyc-2f25b", "local-test-connection.json");
const credential = JSON.parse(fs.readFileSync(credentialPath, "utf8"));
const env = Object.fromEntries(fs.readFileSync(".env", "utf8").split(/\r?\n/).flatMap((line) => { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); return m ? [[m[1], m[2].replace(/^['"]|['"]$/g, "")]] : []; }));
const adminUrl = new URL(env.DATABASE_URL); adminUrl.pathname = `/${credential.database}`;
const runtime = new Pool({ host: credential.host, port: credential.port, database: credential.database, user: credential.user, password: credential.password, max: 2 });
const originalRuntime = new Pool({ host: credential.host, port: credential.port, database: "eazinvoice", user: credential.user, password: credential.password, max: 1 });
const admin = new Pool({ connectionString: adminUrl.toString(), max: 1 });
const results = [];
const check = async (id, fn) => { try { await fn(); results.push({ id, status: "PASS" }); } catch (error) { results.push({ id, status: "FAIL", error: String(error.message || error).replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]") }); } };
const context = async (user, business, statement, values = []) => { const client = await runtime.connect(); try { await client.query("BEGIN"); await client.query("select set_config($1,$2,true)", ["app.kyc_user_id", user]); await client.query("select set_config($1,$2,true)", ["app.business_id", business]); const result = await client.query(statement, values); await client.query("COMMIT"); return result; } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; } finally { client.release(); } };
try {
  await admin.query("insert into eazinvoice_users(id,email,account_status) values ('kyc-user-a','kyc-a@example.invalid','active'),('kyc-user-b','kyc-b@example.invalid','active') on conflict (id) do nothing");
  await admin.query("insert into eazinvoice_businesses(id,owner_user_id,name,status) values ('kyc-biz-a','kyc-user-a','Synthetic A','active'),('kyc-biz-b','kyc-user-b','Synthetic B','active') on conflict (id) do nothing");
  await admin.query("insert into kyc_verification_cases(id,user_id,business_id,subscriber_type) values ('kyc-case-a','kyc-user-a','kyc-biz-a','company'),('kyc-case-b','kyc-user-b','kyc-biz-b','company') on conflict (id) do nothing");
  await check("runtime role is non-privileged", async () => { const row = await admin.query("select rolsuper, rolcreatedb, rolcreaterole, rolbypassrls from pg_roles where rolname=$1", [credential.user]); if (row.rows[0].rolsuper || row.rows[0].rolcreatedb || row.rows[0].rolcreaterole || row.rows[0].rolbypassrls) throw new Error("runtime role has excessive privilege"); });
  await check("authorized company read", async () => { const row = await context("kyc-user-a", "kyc-biz-a", "select id from kyc_verification_cases where id='kyc-case-a'"); if (row.rowCount !== 1) throw new Error("authorized row not visible"); });
  await check("cross-company read isolation", async () => { const row = await context("kyc-user-a", "kyc-biz-a", "select id from kyc_verification_cases where id='kyc-case-b'"); if (row.rowCount !== 0) throw new Error("cross-company row visible"); });
  await check("missing context fails closed", async () => { const row = await runtime.query("select id from kyc_verification_cases"); if (row.rowCount !== 0) throw new Error("rows visible without context"); });
  await check("cross-company insert denied", async () => { try { await context("kyc-user-a", "kyc-biz-a", "insert into kyc_verification_cases(id,user_id,business_id,subscriber_type) values ('kyc-cross','kyc-user-a','kyc-biz-b','company')"); throw new Error("cross-company insert accepted"); } catch (error) { if (/cross-company insert accepted/.test(error.message)) throw error; } });
  await check("runtime role cannot read original user table", async () => { try { await originalRuntime.query("select count(*) from eazinvoice_users"); throw new Error("original table readable"); } catch (error) { if (/original table readable/.test(error.message)) throw error; } });
  console.log(JSON.stringify({ status: results.some((x) => x.status === "FAIL") ? "FAIL" : "PASS", database: credential.database, role: credential.user, results }));
} finally { await runtime.end(); await originalRuntime.end(); await admin.end(); }
