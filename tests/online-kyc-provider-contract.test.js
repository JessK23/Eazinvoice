import test from "node:test";
import assert from "node:assert/strict";
import { createOnlineKycProviderAdapter, createOnlineKycRequest, normalizeOnlineKycResult } from "../apps/api/src/online-kyc-provider-contract.js";

const request = { caseId: "case-3c", userId: "user-3c", businessId: "biz-3c", checkType: "pan", consentId: "cons-3c", idempotencyKey: "idem-3c", input: { pan: "REDACTED" } };

test("provider contract validates scoped, consent-bound requests", () => {
  const normalized = createOnlineKycRequest(request);
  assert.equal(normalized.contractVersion, "1.0");
  assert.equal(normalized.businessId, "biz-3c");
  assert.throws(() => createOnlineKycRequest({ ...request, consentId: "" }), /consentId/);
  assert.throws(() => createOnlineKycRequest({ ...request, checkType: "unknown" }), /Unsupported/);
});

test("provider adapter normalizes verified evidence and strips raw payload", async () => {
  const adapter = createOnlineKycProviderAdapter({ name: "sandbox-pan", supportedChecks: ["pan"], verify: async () => ({ outcome: "verified", providerReference: "ref-3c", evidenceReference: "ev-3c", evidenceHash: "hash-3c" }) });
  const result = await adapter.verify(request);
  assert.equal(result.outcome, "verified");
  assert.equal(result.businessId, "biz-3c");
  assert.equal(result.evidenceReference, "ev-3c");
  assert.equal(Object.hasOwn(result, "rawPayload"), true);
  assert.equal(result.rawPayload, undefined);
});

test("provider failures become normalized fail-closed outcomes", async () => {
  const adapter = createOnlineKycProviderAdapter({ name: "sandbox-pan", supportedChecks: ["pan"], verify: async () => { throw Object.assign(new Error("timeout"), { code: "TIMEOUT", retryable: true }); } });
  const result = await adapter.verify(request);
  assert.equal(result.outcome, "provider_error");
  assert.equal(result.error.code, "TIMEOUT");
  assert.equal(result.error.retryable, true);
});

test("provider results cannot change company or case scope", () => {
  assert.throws(() => normalizeOnlineKycResult({ outcome: "verified", businessId: "other-biz" }, { provider: "provider", request }), /scope/);
});
