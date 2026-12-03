import test from "node:test";
import assert from "node:assert/strict";
import { KYC_LIFECYCLE, acceptAutomatedDecision, evaluateKycFeatureAccess, resolveCurrentKycState } from "../apps/api/src/kyc-lifecycle-integration.js";

test("company-scoped current state requires valid evidence after approval", () => {
  assert.equal(resolveCurrentKycState({ latestDecision: { decision: "approved" }, evidenceValid: false }), KYC_LIFECYCLE.REEVALUATION_REQUIRED);
  assert.equal(resolveCurrentKycState({ latestDecision: { decision: "approved" }, evidenceValid: true }), KYC_LIFECYCLE.VERIFIED);
});

test("manual exception or rejection takes precedence over automated approval", () => {
  assert.equal(resolveCurrentKycState({ manualDecision: { decision: "exception_review" }, latestDecision: { decision: "approved" }, evidenceValid: true }), KYC_LIFECYCLE.EXCEPTION_REVIEW);
  assert.deepEqual(acceptAutomatedDecision({ currentState: KYC_LIFECYCLE.REJECTED, outcome: "verified", mandatoryChecksPass: true }), { accepted: false, status: KYC_LIFECYCLE.REJECTED });
});

test("feature gate is company-specific and keeps entitlement independent", () => {
  assert.equal(evaluateKycFeatureAccess({ selectedBusinessId: "biz-a", recordBusinessId: "biz-b", currentState: KYC_LIFECYCLE.VERIFIED, entitlementActive: true }).allowed, false);
  assert.equal(evaluateKycFeatureAccess({ selectedBusinessId: "biz-a", recordBusinessId: "biz-a", currentState: KYC_LIFECYCLE.REEVALUATION_REQUIRED, entitlementActive: true }).code, "KYC_VERIFICATION_REQUIRED");
  assert.equal(evaluateKycFeatureAccess({ selectedBusinessId: "biz-a", recordBusinessId: "biz-a", currentState: KYC_LIFECYCLE.VERIFIED, entitlementActive: false }).code, "ENTITLEMENT_REQUIRED");
});
