import test from "node:test";
import assert from "node:assert/strict";
import { createKycE2eSessionProvisioner } from "../scripts/lib/kyc-e2e-session-binding.mjs";

test("E2E session binding requires request and strong test secret", () => {
  assert.throws(() => createKycE2eSessionProvisioner({}), /HTTP request/);
  assert.throws(() => createKycE2eSessionProvisioner({ request: async () => {}, secret: "short" }), /strong/);
});

test("E2E session binding uses guarded session endpoint and returns authenticated request", async () => {
  const calls = [];
  const provision = createKycE2eSessionProvisioner({ baseUrl: "http://127.0.0.1:3102", secret: "synthetic-test-secret-123", request: async (url, options) => { calls.push({ url, options }); return { status: 201, payload: { token: "token-a", fixtures: { alpha: { businessId: "biz-a" } } } }; } });
  const session = await provision({});
  assert.equal(calls[0].url, "http://127.0.0.1:3102/__e2e__/session");
  assert.equal(calls[0].options.headers["x-eazinvoice-e2e-secret"], "synthetic-test-secret-123");
  assert.equal((await session.request("/subscriptions", { method: "POST" })).status, 201);
});

test("E2E session binding rejects non-success or incomplete fixture responses", async () => {
  const provision = createKycE2eSessionProvisioner({ request: async () => ({ status: 403, payload: {} }), secret: "synthetic-test-secret-123" });
  await assert.rejects(() => provision({}), /HTTP 403/);
});
