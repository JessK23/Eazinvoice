import test from "node:test";
import assert from "node:assert/strict";
import { createMcaProviderAdapter, validateMcaProviderConfig } from "../apps/api/src/mca-provider-adapter.js";

const request = { caseId: "mca-case", userId: "user-mca", businessId: "biz-mca", consentId: "cons-mca", idempotencyKey: "idem-mca", input: { cin: "U12345MH2020PTC123456" } };

test("MCA provider is disabled by default and validates enabled configuration", async () => {
  assert.equal(validateMcaProviderConfig({}).enabled, false);
  assert.equal((await createMcaProviderAdapter({}).verify(request)).error.code, "MCA_PROVIDER_DISABLED");
  assert.throws(() => validateMcaProviderConfig({ enabled: true, providerName: "mca" }), /endpoint/);
});

test("MCA adapter validates CIN/LLPIN, consent and company scope", async () => {
  const adapter = createMcaProviderAdapter({ config: { enabled: true, providerName: "sandbox-mca", endpoint: "https://sandbox.invalid/mca", credentialRef: "secret-ref", timeoutMs: 5000 }, transport: async ({ request: sent }) => ({ outcome: "verified", caseId: sent.caseId, businessId: sent.businessId, checkType: "mca", evidenceReference: "ev-mca", evidenceHash: "hash-mca" }) });
  assert.equal((await adapter.verify(request)).outcome, "verified");
  assert.equal((await adapter.verify({ ...request, input: { llpin: "AAA1234" } })).outcome, "verified");
  await assert.rejects(() => adapter.verify({ ...request, input: { cin: "bad" } }), /valid CIN or LLPIN/);
  await assert.rejects(() => adapter.verify({ ...request, consentId: "" }), /consent/);
});

test("MCA adapter normalizes provider errors and rejects production synthetic success", async () => {
  const adapter = createMcaProviderAdapter({ config: { enabled: true, providerName: "sandbox-mca", endpoint: "https://sandbox.invalid/mca", credentialRef: "secret-ref", timeoutMs: 5000 }, transport: async () => { throw Object.assign(new Error("unavailable"), { code: "UPSTREAM_UNAVAILABLE", retryable: true }); } });
  const result = await adapter.verify(request);
  assert.equal(result.outcome, "provider_error");
  assert.equal(result.error.code, "UPSTREAM_UNAVAILABLE");
  const production = createMcaProviderAdapter({ config: { enabled: true, providerName: "sandbox-mca", endpoint: "https://sandbox.invalid/mca", credentialRef: "secret-ref", timeoutMs: 5000 }, environment: "production", transport: async () => ({ outcome: "verified" }) });
  assert.equal((await production.verify(request)).outcome, "unavailable");
});
