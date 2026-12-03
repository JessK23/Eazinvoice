import test from "node:test";
import assert from "node:assert/strict";
import {
  createKycCase, transitionKycCase, recordVerificationCheck, recordConsent, withdrawConsent,
  consentIsValid, decideKyc, createMockVerificationProvider, createKycAuditEvent,
} from "../apps/api/src/kyc-automation-foundation.js";

const baseCase = () => createKycCase({ id: "case-a", userId: "user-a", businessId: "biz-a", subscriberType: "individual" });
const consent = () => recordConsent({ id: "consent-a", userId: "user-a", businessId: "biz-a", provider: "mock", purpose: "kyc", version: "1", grantedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 60_000).toISOString() });

test("valid consent and all mandatory checks approve only in the isolated decision engine", () => {
  let c = transitionKycCase(baseCase(), "consent_pending");
  c = transitionKycCase(c, "verification_in_progress");
  c = recordVerificationCheck(c, { provider: "mock", checkType: "identity", outcome: "verified" });
  assert.deepEqual(decideKyc({ kycCase: c, requiredChecks: ["identity"], consents: [consent()] }), { decision: "approved", reason: "all_required_checks_verified" });
});

test("withdrawn or expired consent cannot approve", () => {
  const c = baseCase(); const withdrawn = withdrawConsent(consent());
  assert.equal(consentIsValid(withdrawn), false);
  assert.equal(decideKyc({ kycCase: c, requiredChecks: [], consents: [withdrawn] }).decision, "manual_review_required");
  const expired = recordConsent({ ...consent(), expiresAt: new Date(Date.now() - 1).toISOString() });
  assert.equal(consentIsValid(expired), false);
});

test("mismatch and unavailable provider outcomes fail closed", () => {
  let c = recordVerificationCheck(baseCase(), { provider: "mock", checkType: "identity", outcome: "mismatch" });
  assert.equal(decideKyc({ kycCase: c, requiredChecks: ["identity"], consents: [consent()] }).decision, "rejected");
  c = recordVerificationCheck(baseCase(), { provider: "mock", checkType: "identity", outcome: "unavailable" });
  assert.equal(decideKyc({ kycCase: c, requiredChecks: ["identity"], consents: [consent()] }).decision, "manual_review_required");
});

test("missing checks remain pending and invalid transitions are rejected", () => {
  assert.equal(decideKyc({ kycCase: baseCase(), requiredChecks: ["pan"], consents: [consent()] }).reason, "missing_mandatory_evidence");
  assert.throws(() => transitionKycCase(baseCase(), "approved"), /Invalid KYC case state/);
});

test("mock provider supports deterministic success, timeout and unavailable scenarios", async () => {
  assert.throws(() => createMockVerificationProvider(), /test-only/);
  assert.equal((await createMockVerificationProvider({ allowMock: true }).verify({ checkType: "identity" })).outcome, "verified");
  await assert.rejects(createMockVerificationProvider({ allowMock: true, scenarios: { identity: "timeout" } }).verify({ checkType: "identity" }), /timeout/i);
  await assert.rejects(createMockVerificationProvider({ allowMock: true, scenarios: { identity: "unavailable" } }).verify({ checkType: "identity" }), /unavailable/i);
});

test("audit metadata excludes secrets and raw identity values", () => {
  const event = createKycAuditEvent({ caseId: "case-a", userId: "user-a", action: "verification", metadata: { providerRef: "ref", aadhaarNumber: "should-not-persist", accessToken: "secret" } });
  assert.deepEqual(event.metadata, { providerRef: "ref" });
});
