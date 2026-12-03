import test from "node:test";
import assert from "node:assert/strict";
import { createUdyamProviderAdapter, validateUdyamProviderConfig } from "../apps/api/src/udyam-provider-adapter.js";

const request = { caseId: "udyam-case", userId: "user-udyam", businessId: "biz-udyam", consentId: "cons-udyam", idempotencyKey: "idem-udyam", input: { udyam: "UDYAM-MH-12-1234567" } };

test("Udyam provider is disabled by default and validates enabled configuration", async () => {
  assert.equal(validateUdyamProviderConfig({}).enabled, false);
  assert.equal((await createUdyamProviderAdapter({}).verify(request)).error.code, "UDYAM_PROVIDER_DISABLED");
  assert.throws(() => validateUdyamProviderConfig({ enabled: true, providerName: "udyam" }), /endpoint/);
});

test("Udyam adapter validates registration number, consent and company scope", async () => {
  const adapter = createUdyamProviderAdapter({ config: { enabled: true, providerName: "sandbox-udyam", endpoint: "https://sandbox.invalid/udyam", credentialRef: "secret-ref", timeoutMs: 5000 }, transport: async ({ request: sent }) => ({ outcome: "verified", caseId: sent.caseId, businessId: sent.businessId, checkType: "udyam", evidenceReference: "ev-udyam", evidenceHash: "hash-udyam" }) });
  assert.equal((await adapter.verify(request)).outcome, "verified");
  await assert.rejects(() => adapter.verify({ ...request, input: { udyam: "bad" } }), /valid Udyam/);
  await assert.rejects(() => adapter.verify({ ...request, consentId: "" }), /consent/);
});

test("Udyam adapter normalizes provider errors and rejects production synthetic success", async () => {
  const adapter = createUdyamProviderAdapter({ config: { enabled: true, providerName: "sandbox-udyam", endpoint: "https://sandbox.invalid/udyam", credentialRef: "secret-ref", timeoutMs: 5000 }, transport: async () => { throw Object.assign(new Error("timeout"), { code: "TIMEOUT", retryable: true }); } });
  assert.equal((await adapter.verify(request)).error.code, "TIMEOUT");
  const production = createUdyamProviderAdapter({ config: { enabled: true, providerName: "sandbox-udyam", endpoint: "https://sandbox.invalid/udyam", credentialRef: "secret-ref", timeoutMs: 5000 }, environment: "production", transport: async () => ({ outcome: "verified" }) });
  assert.equal((await production.verify(request)).outcome, "unavailable");
});
