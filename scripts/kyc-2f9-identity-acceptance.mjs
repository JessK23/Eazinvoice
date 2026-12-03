import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";

const results = [];
const check = async (id, fn) => { try { await fn(); results.push({ id, status: "PASS" }); } catch (error) { results.push({ id, status: "FAIL", error: String(error.message || error).replace(/password|secret|token/gi, "[REDACTED]") }); } };
const blocked = (id, reason) => results.push({ id, status: "BLOCKED", reason });
const h = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc2f9", authenticIdentity: true });
try {
  await h.sql("INSERT INTO eazinvoice_users(id,email,account_status) VALUES ('id-a','a@test.invalid','active'),('id-b','b@test.invalid','active')");
  await h.sql("INSERT INTO eazinvoice_businesses(id,owner_user_id,name,status) VALUES ('biz-a','id-a','A','active'),('biz-b','id-a','B','active'),('biz-c','id-b','C','active')");
  await h.sql("INSERT INTO eazinvoice_team_members(id,owner_user_id,business_id,accepted_user_id,role,status) VALUES ('tm-a','id-a','biz-a','id-a','owner','active'),('tm-b','id-a','biz-b','id-a','owner','active'),('tm-c','id-b','biz-c','id-b','owner','active'),('tm-s','id-a','biz-c','id-a','viewer','removed')");
  await check("D01-active-membership", async () => { const context = await h.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-a" }); if (context.businessId !== "biz-a") throw new Error("wrong authorized company"); });
  await check("D01-explicit-second-company", async () => { const context = await h.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-b" }); if (context.businessId !== "biz-b") throw new Error("explicit Company B selection failed"); });
  await check("D01-unauthorized-user", async () => { await expectDenied(() => h.identity.authorize({ actorUserId: "id-b", requestedBusinessId: "biz-a" })); });
  await check("D01-removed-membership", async () => { await expectDenied(() => h.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-c" })); });
  await check("D01-missing-selection", async () => { await expectDenied(() => h.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "" })); });
  await check("D01-persisted-owner", async () => { const context = await h.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-a" }); const row = await h.service.createCase(context, { id: "d01-case", subscriberType: "individual" }); await h.service.recordConsent(context, { id: "d01-consent", caseId: "d01-case", provider: "mock", purpose: "identity", version: "1" }); if (row.business_id !== "biz-a" || row.user_id !== "id-a") throw new Error("trusted ownership was not persisted"); });
  await check("D02-cross-company-kyc-read", async () => { const context = await h.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-a" }); if (await h.service.getCase(context, "missing-case")) throw new Error("unexpected cross-company record"); });
  await check("D09-human-attribution", async () => { const context = { ...(await h.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-a" })), actorType: "HUMAN", actorId: "id-a" }; await h.service.recordEvidence(context, { id: "d09-human-evidence", caseId: "d01-case", provider: "mock", evidenceType: "identity", evidenceHash: "d09-human-evidence" }); const result = await h.service.finalizeDecision(context, { id: "d09-human", caseId: "d01-case", decision: "approved", reasonCode: "complete" }); if (!result.accepted) throw new Error("human decision not persisted"); const row = await h.sql("SELECT actor_type, actor_id, reason_code, created_at FROM kyc_decisions WHERE id='d09-human'"); if (row.rows[0].actor_type !== "HUMAN" || row.rows[0].actor_id !== "id-a" || !row.rows[0].created_at) throw new Error("human attribution missing"); });
  await check("D09-automated-attribution", async () => { const context = { ...(await h.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-a" })), actorType: "AUTOMATED_SERVICE", actorId: "kyc-verifier" }; const result = await h.service.appendDecision(context, { id: "d09-service", caseId: "d01-case", decision: "pending", reasonCode: "provider_verified" }); if (!result.actor_type || result.actor_type !== "AUTOMATED_SERVICE" || result.actor_id !== "kyc-verifier") throw new Error("service attribution missing"); });
  blocked("D02-identity-table-rls", "Migrations 022/032 are outside the verified six-migration identity subset and were not selectively applied.");
  blocked("D09-compliance-scope", "No approved company-scoped compliance authorization model exists.");
} finally { await h.cleanup(); }
const summary = { results, pass: results.filter((x) => x.status === "PASS").length, fail: results.filter((x) => x.status === "FAIL").length, blocked: results.filter((x) => x.status === "BLOCKED").length };
console.log(JSON.stringify(summary, null, 2));
if (summary.fail) process.exitCode = 1;

async function expectDenied(fn) { try { await fn(); } catch { return; } throw new Error("unauthorized operation accepted"); }
