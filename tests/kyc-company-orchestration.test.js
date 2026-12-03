import test from "node:test";
import assert from "node:assert/strict";
import { createCompanyKycOrchestrator, getCompanyKycPlan } from "../apps/api/src/kyc-company-orchestration.js";

const auth = async ({ actorUserId, requestedBusinessId }) => ({ source: "server-authorized", userId: actorUserId, businessId: requestedBusinessId });
const provider = { async verify({ checkType }) { return { provider: "mock", outcome: checkType === "pan" ? "verified" : "pending" }; } };

test("entity plan is PAN-first and conditional", () => {
  assert.deepEqual(getCompanyKycPlan("individual").map((step) => [step.id, step.applicable]), [["pan", true], ["gstin", false], ["mca", false], ["udyam", false], ["final", true]]);
  assert.equal(getCompanyKycPlan("company").every((step) => step.applicable), true);
});

test("feature is disabled by default", async () => {
  const service = createCompanyKycOrchestrator({ authorize: auth, persistence: {}, provider });
  await assert.rejects(() => service.plan({ actorUserId: "u1", businessId: "b1", entityType: "company" }), /disabled/);
});

test("authorization is performed for the explicitly selected company", async () => {
  const seen = [];
  const service = createCompanyKycOrchestrator({ featureEnabled: true, authorize: async (input) => { seen.push(input); return { source: "server-authorized", userId: input.actorUserId, businessId: input.requestedBusinessId }; }, persistence: { getCase: async () => ({ checks: [] }) }, provider });
  const plan = await service.plan({ actorUserId: "u1", businessId: "b2", entityType: "company" });
  assert.equal(plan.context.businessId, "b2");
  await assert.rejects(() => service.startStep({ actorUserId: "u1", businessId: "b2", caseId: "c1", entityType: "company", stepId: "gstin", consentId: "co1" }), /PAN/);
  assert.deepEqual(seen.map((entry) => entry.requestedBusinessId), ["b2", "b2"]);
});

test("mock outcomes are returned without granting a production decision", async () => {
  const service = createCompanyKycOrchestrator({ featureEnabled: true, authorize: auth, persistence: { getCase: async () => ({ checks: [] }) }, provider });
  const result = await service.startStep({ actorUserId: "u1", businessId: "b1", caseId: "c1", entityType: "individual", stepId: "pan", consentId: "co1" });
  assert.equal(result.outcome, "verified");
  assert.equal(result.audit.metadata.mock, true);
});

test("verified step persists provider evidence and unlocks the next step", async () => {
  const calls = [];
  const persistence = {
    async getCase() { return { checks: [] }; },
    async getStepProgress() { return calls.filter((call) => call.type === "evidence").map((call) => ({ check_type: call.input.evidenceType, outcome: "verified" })); },
    async recordProviderEvent(context, input) { calls.push({ type: "event", context, input }); return { accepted: true }; },
    async recordEvidence(context, input) { calls.push({ type: "evidence", context, input }); return { accepted: true }; },
  };
  const service = createCompanyKycOrchestrator({ featureEnabled: true, authorize: auth, persistence, provider });
  await service.startStep({ actorUserId: "u1", businessId: "b1", caseId: "c1", entityType: "company", stepId: "pan", consentId: "co1" });
  const next = await service.startStep({ actorUserId: "u1", businessId: "b1", caseId: "c1", entityType: "company", stepId: "gstin", consentId: "co1" });
  assert.equal(next.outcome, "pending");
  assert.deepEqual(calls.map((call) => call.type), ["event", "evidence", "event"]);
  assert.equal(calls[0].context.businessId, "b1");
});
