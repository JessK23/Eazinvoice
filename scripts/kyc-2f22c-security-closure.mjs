import assert from "node:assert/strict";
import { createCompanyKycOrchestrator } from "../apps/api/src/kyc-company-orchestration.js";
import { createMockVerificationProvider } from "../apps/api/src/kyc-automation-foundation.js";
import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";

const h = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-2f22c" });
const results = [];
const check = async (name, fn) => { try { await fn(); results.push({ name, status: "PASS" }); } catch (error) { results.push({ name, status: "FAIL", reason: String(error.message || error).replace(/password|secret|token/gi, "[REDACTED]") }); } };
const auth = async ({ actorUserId, requestedBusinessId }) => ({ source: "server-authorized", userId: actorUserId, businessId: requestedBusinessId, actorType: "HUMAN", actorId: actorUserId });
const provider = createMockVerificationProvider({ allowMock: true, scenarios: { pan: "verified", gstin: "verified" } });
try {
  const a = h.context("user-a", "biz-a");
  const b = h.context("user-b", "biz-b");
  const orchestration = createCompanyKycOrchestrator({ featureEnabled: true, authorize: auth, persistence: h.service, provider });
  await h.service.createCase(a, { id: "closure-a", subscriberType: "company" });
  await h.service.recordConsent(a, { id: "closure-consent-a", caseId: "closure-a", provider: "mock", purpose: "company-kyc-verification", version: "1" });
  await check("expired evidence does not unlock GSTIN", async () => { await h.sql("INSERT INTO kyc_evidence (id,case_id,user_id,business_id,provider,evidence_type,evidence_hash,expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now()-interval '1 minute')", ["expired-pan", "closure-a", "user-a", "biz-a", "mock", "pan", "expired-pan"]); await assert.rejects(() => orchestration.startStep({ actorUserId: "user-a", businessId: "biz-a", caseId: "closure-a", entityType: "company", stepId: "gstin", consentId: "closure-consent-a" }), /PAN/); });
  await check("invalidated evidence blocks progression", async () => { const pan = await orchestration.startStep({ actorUserId: "user-a", businessId: "biz-a", caseId: "closure-a", entityType: "company", stepId: "pan", consentId: "closure-consent-a" }); const row = await h.sql("SELECT id FROM kyc_evidence WHERE case_id=$1 AND evidence_type='pan' AND invalidated_at IS NULL ORDER BY created_at DESC LIMIT 1", ["closure-a"]); await h.service.invalidateEvidence(a, row.rows[0].id, "test invalidation"); await assert.rejects(() => orchestration.startStep({ actorUserId: "user-a", businessId: "biz-a", caseId: "closure-a", entityType: "company", stepId: "gstin", consentId: "closure-consent-a" }), /PAN/); assert.ok(pan.audit); });
  await check("Company B is unaffected by Company A invalidation", async () => { await h.service.createCase(b, { id: "closure-b", subscriberType: "company" }); const row = await h.sql("SELECT current_verification_state FROM kyc_verification_cases WHERE id=$1", ["closure-b"]); assert.equal(row.rows[0].current_verification_state, "not_started"); });
  await check("withdrawn consent rejects provider callback", async () => { await h.service.withdrawConsent(a, "closure-consent-a"); const result = await h.service.processProviderEvent(a, { id: "withdrawn-callback", provider: "mock", purpose: "company-kyc-verification", externalEventId: "withdrawn-callback", caseId: "closure-a", eventHash: "withdrawn-callback", outcome: "verified" }); assert.equal(result.status, "consent_invalid"); });
  await check("duplicate callback is idempotent", async () => { const input = { id: "closure-duplicate", provider: "mock", purpose: "company-kyc-verification", externalEventId: "closure-duplicate", caseId: "closure-b", eventHash: "closure-duplicate", outcome: "pending" }; await h.service.recordConsent(b, { id: "closure-consent-b", caseId: "closure-b", provider: "mock", purpose: "company-kyc-verification", version: "1" }); const one = await h.service.processProviderEvent(b, input); const two = await h.service.processProviderEvent(b, input); assert.equal(one.accepted, true); assert.equal(two.accepted, false); });
  console.log(JSON.stringify({ status: results.some((r) => r.status === "FAIL") ? "PARTIAL" : "PASS", database: "disposable-postgresql-17", results }));
} finally { await h.cleanup(); }
