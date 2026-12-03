import test from "node:test";
import assert from "node:assert/strict";
import { createConcreteKycGateScenarios } from "../scripts/lib/kyc-http-scenario-bindings.mjs";
import { HTTP_KYC_GATE_CASES } from "../scripts/lib/kyc-http-gate-acceptance.mjs";

test("concrete bindings map all eight cases to authenticated subscription HTTP requests", () => {
  const scenarios = createConcreteKycGateScenarios({ fixture: { businessId: "biz-a", otherBusinessId: "biz-b", plan: "standard" }, session: { token: "synthetic-session" } });
  assert.deepEqual(Object.keys(scenarios), HTTP_KYC_GATE_CASES);
  assert.equal(scenarios["wrong-company-denied"].body.includes("biz-b"), true);
  assert.equal(scenarios["automated-provider-verified-allowed"].headers.authorization, "Bearer synthetic-session");
});

test("bindings fail closed without fixture identity or session", () => {
  assert.throws(() => createConcreteKycGateScenarios({ fixture: {}, session: {} }), /businessId/);
  assert.throws(() => createConcreteKycGateScenarios({ fixture: { businessId: "biz", plan: "standard" }, session: {} }), /session token/);
});

test("bindings assert fail-closed and authoritative outcomes", async () => {
  const scenarios = createConcreteKycGateScenarios({ fixture: { businessId: "biz-a", plan: "standard" }, session: { token: "session" } });
  await scenarios["pending-state-denied"].assertPayload({ status: "kyc_pending" });
  assert.throws(() => scenarios["automated-provider-verified-allowed"].assertPayload({ status: "kyc_pending" }), /remained KYC pending/);
});
