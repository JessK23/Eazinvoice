import test from "node:test";
import assert from "node:assert/strict";
import { createDigiLockerProviderAdapter, validateDigiLockerProviderConfig } from "../apps/api/src/digilocker-provider-adapter.js";

const config = { enabled: true, providerName: "sandbox-digilocker", clientIdRef: "client-ref", credentialRef: "secret-ref", redirectUri: "https://localhost.invalid/kyc/callback" };
const request = { caseId: "dl-case", userId: "user-dl", businessId: "biz-dl", consentId: "cons-dl", idempotencyKey: "idem-dl", input: { documentType: "pan" }, state: "state-1" };

test("DigiLocker is disabled by default and validates consent-oriented configuration", async () => {
  assert.equal(validateDigiLockerProviderConfig({}).enabled, false);
  assert.equal((await createDigiLockerProviderAdapter({}).beginAuthorization(request)).status, "unavailable");
  assert.throws(() => validateDigiLockerProviderConfig({ enabled: true, providerName: "dl" }), /client ID/);
});

test("DigiLocker authorization uses explicit state and callback scope", async () => {
  const adapter = createDigiLockerProviderAdapter({ config, authorizationUrl: async ({ state }) => `https://sandbox.invalid/authorize?state=${state}`, exchangeCode: async ({ request: sent }) => ({ outcome: "verified", evidenceReference: "issued-doc-ref", evidenceHash: "hash-dl", caseId: sent.caseId, businessId: sent.businessId }) });
  assert.equal((await adapter.beginAuthorization(request)).status, "redirect");
  assert.equal((await adapter.completeAuthorization({ ...request, expectedState: "state-1", code: "code-1" })).outcome, "verified");
  await assert.rejects(() => adapter.completeAuthorization({ ...request, expectedState: "other", code: "code-1" }), /state mismatch/);
});

test("DigiLocker rejects missing callback code and production activation", async () => {
  const adapter = createDigiLockerProviderAdapter({ config, authorizationUrl: async () => "https://sandbox.invalid", exchangeCode: async () => ({ outcome: "verified" }) });
  await assert.rejects(() => adapter.completeAuthorization({ ...request, expectedState: "state-1" }), /Authorization code/);
  const production = createDigiLockerProviderAdapter({ config, environment: "production", authorizationUrl: async () => "x", exchangeCode: async () => ({ outcome: "verified" }) });
  assert.equal((await production.beginAuthorization(request)).status, "unavailable");
});
