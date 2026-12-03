import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";

const results = [];
const check = async (id, fn) => { try { await fn(); results.push({ id, status: "PASS" }); } catch (error) { results.push({ id, status: "FAIL", error: String(error?.message || error).replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]") }); } };
let h;
try {
  h = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-2f20", authenticIdentity: true });
  const { identity, runtime, service, context } = h; const a = context("id-a", "biz-a");
  await h.sql("INSERT INTO eazinvoice_users(id,email,account_status) VALUES ('id-a','a@kyc.invalid','active'),('id-b','b@kyc.invalid','active')");
  await h.sql("INSERT INTO eazinvoice_businesses(id,owner_user_id,name,status) VALUES ('biz-a','id-a','A','active'),('biz-b','id-a','B','active'),('biz-c','id-b','C','active')");
  await h.sql("INSERT INTO eazinvoice_team_members(id,owner_user_id,business_id,accepted_user_id,role,status) VALUES ('tm-a','id-a','biz-a','id-a','owner','active'),('tm-b','id-a','biz-b','id-a','owner','active'),('tm-c','id-b','biz-c','id-b','owner','active'),('tm-removed','id-a','biz-c','id-a','viewer','removed')");
  const rls = async (user, business, statement, values = []) => { const client = await runtime.connect(); try { await client.query("BEGIN"); await client.query("SELECT set_config($1,$2,true)", ["app.kyc_user_id", user]); await client.query("SELECT set_config($1,$2,true)", ["app.business_id", business]); const result = await client.query(statement, values); await client.query("COMMIT"); return result; } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; } finally { client.release(); } };
  await check("D01 active explicit company authorization", async () => { const c = await identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-a" }); if (c.businessId !== "biz-a") throw new Error("wrong company context"); });
  await check("D01 explicit second company", async () => { const c = await identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-b" }); if (c.businessId !== "biz-b") throw new Error("second company selection failed"); });
  await check("D01 missing company denied", async () => { await expectDenied(() => identity.authorize({ actorUserId: "id-a", requestedBusinessId: "" })); });
  await check("D01 unauthorized company denied", async () => { await expectDenied(() => identity.authorize({ actorUserId: "id-b", requestedBusinessId: "biz-a" })); });
  await check("D01 spoofed caller claims ignored", async () => { await expectDenied(() => identity.authorize({ actorUserId: "id-b", requestedBusinessId: "biz-a", businessId: "biz-a" })); });
  await check("D01 missing membership denied", async () => { await expectDenied(() => identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-c" })); });
  await check("D02 authorized restricted read", async () => { const row = await rls("user-a", "biz-a", "SELECT count(*)::int AS count FROM kyc_verification_cases WHERE id='case-a'"); if (row.rows[0].count !== 1) throw new Error("authorized read failed"); });
  await check("D02 cross-company read isolated", async () => { const row = await rls("user-a", "biz-a", "SELECT count(*)::int AS count FROM kyc_verification_cases WHERE id='case-b'"); if (row.rows[0].count !== 0) throw new Error("cross-company row visible"); });
  await check("D02 missing context denied", async () => { const row = await runtime.query("SELECT count(*)::int AS count FROM kyc_verification_cases"); if (row.rows[0].count !== 0) throw new Error("missing context visible"); });
  await check("D02 cross-company write denied", async () => { await expectDenied(() => rls("user-a", "biz-a", "INSERT INTO kyc_verification_cases(id,user_id,business_id,subscriber_type) VALUES ('d02-cross','user-a','biz-b','individual')")); });
  await check("D02 service authorization precedes persistence", async () => { await expectDenied(() => service.getCase({ source: "frontend", userId: "id-a", businessId: "biz-a" }, "case-a")); });
} catch (error) { results.push({ id: "SETUP", status: "FAIL", error: String(error?.message || error) }); } finally { await h?.cleanup().catch((error) => results.push({ id: "CLEANUP", status: "FAIL", error: String(error?.message || error) })); }
async function expectDenied(fn) { try { await fn(); throw new Error("unauthorized operation accepted"); } catch (error) { if (/unauthorized operation accepted/.test(error.message)) throw error; } }
const summary = { results, pass: results.filter((x) => x.status === "PASS").length, fail: results.filter((x) => x.status === "FAIL").length, blocked: ["D02-production-identity-RLS-equivalence"].length, d01Pass: results.filter((x) => x.id.startsWith("D01") && x.status === "PASS").length === 6, d02Pass: false };
console.log(JSON.stringify(summary, null, 2));
if (summary.fail) process.exitCode = 1;
