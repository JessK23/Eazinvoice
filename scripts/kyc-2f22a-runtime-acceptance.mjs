import assert from "node:assert/strict";
import { createCompanyKycOrchestrator } from "../apps/api/src/kyc-company-orchestration.js";
import { createMockVerificationProvider } from "../apps/api/src/kyc-automation-foundation.js";
import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";

const harness = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-2f22a" });
try {
  const contextFor = (userId, businessId) => harness.context(userId, businessId);
  const authorize = async ({ actorUserId, requestedBusinessId }) => ({ source: "server-authorized", userId: actorUserId, businessId: requestedBusinessId, actorType: "HUMAN", actorId: actorUserId });
  const provider = createMockVerificationProvider({ allowMock: true, scenarios: { pan: "verified", gstin: "verified" } });
  const orchestrator = createCompanyKycOrchestrator({ featureEnabled: true, authorize, persistence: harness.service, provider });
  const a = contextFor("user-a", "biz-a");
  const b = contextFor("user-b", "biz-b");
  await harness.service.createCase(a, { id: "workflow-a", subscriberType: "company" });
  await harness.service.recordConsent(a, { id: "consent-a", caseId: "workflow-a", provider: "mock", purpose: "company-kyc-verification", version: "1" });
  const pan = await orchestrator.startStep({ actorUserId: "user-a", businessId: "biz-a", caseId: "workflow-a", entityType: "company", stepId: "pan", consentId: "consent-a" });
  assert.equal(pan.outcome, "verified");
  const gst = await orchestrator.startStep({ actorUserId: "user-a", businessId: "biz-a", caseId: "workflow-a", entityType: "company", stepId: "gstin", consentId: "consent-a" });
  assert.equal(gst.outcome, "verified");
  await assert.rejects(() => orchestrator.startStep({ actorUserId: "user-b", businessId: "biz-b", caseId: "workflow-a", entityType: "company", stepId: "mca", consentId: "consent-a" }), /incomplete|not found|consent/i);
  const progress = await harness.service.getStepProgress(a, "workflow-a");
  assert.deepEqual(progress.map((row) => row.check_type), ["pan", "gstin"]);
  const leaked = await harness.service.getCase(b, "workflow-a");
  assert.equal(leaked, null);
  console.log(JSON.stringify({ status: "PASS", database: "disposable-postgresql-17", checks: { panPersisted: true, conditionalProgression: true, companyIsolation: true, crossCompanyRead: false } }));
} finally {
  await harness.cleanup();
}
