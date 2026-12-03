import test from "node:test";
import assert from "node:assert/strict";
import { createPanProviderAdapter, validatePanProviderConfig } from "../apps/api/src/pan-provider-adapter.js";

const request = { caseId: "pan-case", userId: "user-pan", businessId: "biz-pan", consentId: "cons-pan", idempotencyKey: "idem-pan", input: { pan: "ABCDE1234F" } };

test("PAN provider is disabled by default and rejects enabled configs without credentials", async () => {
  assert.equal(validatePanProviderConfig({}).enabled, false);
  const adapter = createPanProviderAdapter({});
  const result = await adapter.verify(request);
  assert.equal(result.outcome, "unavailable");
  assert.equal(result.error.code, "PAN_PROVIDER_DISABLED");
  assert.throws(() => validatePanProviderConfig({ enabled: true, providerName: "pan" }), /endpoint/);
});

test("PAN adapter validates subject scope, consent and PAN shape without network calls", async () => {
  const adapter = createPanProviderAdapter({ config: { enabled: true, providerName: "sandbox-pan", endpoint: "https://sandbox.invalid/pan", credentialRef: "secret-ref", timeoutMs: 5000 }, transport: async ({ request: sent }) => ({ outcome: "verified", caseId: sent.caseId, businessId: sent.businessId, checkType: "pan", evidenceReference: "ev-pan", evidenceHash: "hash-pan" }) });
  const result = await adapter.verify(request);
  assert.equal(result.outcome, "verified");
  await assert.rejects(() => adapter.verify({ ...request, input: { pan: "bad" } }), /valid PAN/);
  await assert.rejects(() => adapter.verify({ ...request, consentId: "" }), /consent/);
});

test("PAN adapter never returns raw provider payload or allows production synthetic success", async () => {
  const production = createPanProviderAdapter({ config: { enabled: true, providerName: "sandbox-pan", endpoint: "https://sandbox.invalid/pan", credentialRef: "secret-ref", timeoutMs: 5000 }, environment: "production", transport: async () => ({ outcome: "verified", rawPayload: { pan: "secret" } }) });
  const result = await production.verify(request);
  assert.equal(result.outcome, "unavailable");
  assert.equal(result.rawPayload, undefined);
});
