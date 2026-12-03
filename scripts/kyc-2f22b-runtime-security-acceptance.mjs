import assert from "node:assert/strict";
import { createCompanyKycOrchestrator } from "../apps/api/src/kyc-company-orchestration.js";
import { createMockVerificationProvider } from "../apps/api/src/kyc-automation-foundation.js";
import { createKycPersistenceService } from "../apps/api/src/kyc-persistence-service.js";
import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";

const h = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-2f22b" });
const checks = [];
const record = async (name, fn) => { try { await fn(); checks.push({ name, status: "PASS" }); } catch (error) { checks.push({ name, status: "FAIL", reason: String(error.message || error).replace(/password|secret|token/gi, "[REDACTED]") }); } };
try {
  const a = h.context("user-a", "biz-a");
  const b = h.context("user-b", "biz-b");
  const authorize = async ({ actorUserId, requestedBusinessId }) => ({ source: "server-authorized", userId: actorUserId, businessId: requestedBusinessId, actorType: "HUMAN", actorId: actorUserId });
  const provider = createMockVerificationProvider({ allowMock: true, scenarios: { pan: "verified" } });
  const orchestration = createCompanyKycOrchestrator({ featureEnabled: true, authorize, persistence: h.service, provider });
  await h.service.createCase(a, { id: "security-a", subscriberType: "company" });
  await h.service.recordConsent(a, { id: "security-consent-a", caseId: "security-a", provider: "mock", purpose: "company-kyc-verification", version: "1" });
  await record("PAN persists through orchestration", async () => { const result = await orchestration.startStep({ actorUserId: "user-a", businessId: "biz-a", caseId: "security-a", entityType: "company", stepId: "pan", consentId: "security-consent-a" }); assert.equal(result.outcome, "verified"); assert.equal((await h.service.getStepProgress(a, "security-a")).length, 1); });
  await record("cross-company case access is denied", async () => { assert.equal(await h.service.getCase(b, "security-a"), null); });
  await record("wrong-company consent cannot finalize", async () => { await assert.rejects(() => h.service.finalizeDecision(b, { id: "wrong-decision", caseId: "security-a", decision: "approved", reasonCode: "wrong-company" }), /not found|authorized/i); });
  await record("consent withdrawal blocks finalization", async () => { await h.service.withdrawConsent(a, "security-consent-a"); const result = await h.service.finalizeDecision(a, { id: "withdrawn-decision", caseId: "security-a", decision: "approved", reasonCode: "withdrawn" }); assert.equal(result.status, "consent_invalid"); });
  await record("failure before provider event leaves no row", async () => { const failing = createKycPersistenceService({ pool: h.runtime, failureInjector: (point) => { if (point === "before-provider-event") throw new Error("injected provider failure"); } }); await assert.rejects(() => failing.recordProviderEvent(a, { id: "failed-event", provider: "mock", externalEventId: "failed-event", caseId: "security-a", eventHash: "failed-event", outcome: "verified" })); const row = await h.sql("SELECT id FROM kyc_provider_events WHERE id = $1", ["failed-event"]); assert.equal(row.rowCount, 0); });
  await record("duplicate provider event is idempotent", async () => { const input = { id: "duplicate-event", provider: "mock", externalEventId: "duplicate-event", caseId: "security-a", eventHash: "duplicate-event", outcome: "pending" }; const one = await h.service.recordProviderEvent(a, input); const two = await h.service.recordProviderEvent(a, input); assert.equal(one.accepted, true); assert.equal(two.accepted, false); });
  console.log(JSON.stringify({ status: checks.some((check) => check.status === "FAIL") ? "PARTIAL" : "PASS", database: "disposable-postgresql-17", checks }));
} finally { await h.cleanup(); }
