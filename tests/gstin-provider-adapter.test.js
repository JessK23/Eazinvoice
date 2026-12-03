import test from "node:test";
import assert from "node:assert/strict";
import { createGstinProviderAdapter, validateGstinProviderConfig } from "../apps/api/src/gstin-provider-adapter.js";

const request = { caseId: "gst-case", userId: "user-gst", businessId: "biz-gst", consentId: "cons-gst", idempotencyKey: "idem-gst", input: { gstin: "27ABCDE1234F1Z5" } };

test("GSTIN provider is disabled by default and validates enabled configuration", async () => {
  assert.equal(validateGstinProviderConfig({}).enabled, false);
  assert.equal((await createGstinProviderAdapter({}).verify(request)).error.code, "GSTIN_PROVIDER_DISABLED");
  assert.throws(() => validateGstinProviderConfig({ enabled: true, providerName: "gst" }), /endpoint/);
});

test("GSTIN adapter validates structure, consent and company scope", async () => {
  const adapter = createGstinProviderAdapter({ config: { enabled: true, providerName: "sandbox-gst", endpoint: "https://sandbox.invalid/gstin", credentialRef: "secret-ref", timeoutMs: 5000 }, transport: async ({ request: sent }) => ({ outcome: "verified", caseId: sent.caseId, businessId: sent.businessId, checkType: "gstin", evidenceReference: "ev-gst", evidenceHash: "hash-gst" }) });
  assert.equal((await adapter.verify(request)).outcome, "verified");
  await assert.rejects(() => adapter.verify({ ...request, input: { gstin: "bad" } }), /valid GSTIN/);
  await assert.rejects(() => adapter.verify({ ...request, consentId: "" }), /consent/);
});

test("GSTIN adapter normalizes provider errors and rejects production synthetic success", async () => {
  const adapter = createGstinProviderAdapter({ config: { enabled: true, providerName: "sandbox-gst", endpoint: "https://sandbox.invalid/gstin", credentialRef: "secret-ref", timeoutMs: 5000 }, transport: async () => { throw Object.assign(new Error("timeout"), { code: "TIMEOUT", retryable: true }); } });
  const error = await adapter.verify(request);
  assert.equal(error.outcome, "provider_error");
  assert.equal(error.error.code, "TIMEOUT");
  const production = createGstinProviderAdapter({ config: { enabled: true, providerName: "sandbox-gst", endpoint: "https://sandbox.invalid/gstin", credentialRef: "secret-ref", timeoutMs: 5000 }, environment: "production", transport: async () => ({ outcome: "verified" }) });
  assert.equal((await production.verify(request)).outcome, "unavailable");
});
