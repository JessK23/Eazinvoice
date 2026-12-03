import test from "node:test";
import assert from "node:assert/strict";
import { createKycHttpGateFixtureOrchestrator, KYC_HTTP_GATE_FIXTURE_PLANS } from "../scripts/lib/kyc-http-gate-fixtures.mjs";
import { HTTP_KYC_GATE_CASES } from "../scripts/lib/kyc-http-gate-acceptance.mjs";

test("fixture plan covers every canonical HTTP gate case", () => {
  assert.deepEqual(Object.keys(KYC_HTTP_GATE_FIXTURE_PLANS).sort(), [...HTTP_KYC_GATE_CASES].sort());
  assert.equal(KYC_HTTP_GATE_FIXTURE_PLANS["automated-provider-verified-allowed"].expectedStatus, 200);
});

test("orchestrator creates authenticated request definitions and preserves cleanup", async () => {
  let cleaned = false;
  const setup = createKycHttpGateFixtureOrchestrator({
    createFixture: async () => ({ scenarios: Object.fromEntries(HTTP_KYC_GATE_CASES.map((id) => [id, { path: `/gate/${id}`, headers: { authorization: "fixture" } }])), cleanup: async () => { cleaned = true; } }),
    request: async () => ({ status: 403 }),
  });
  const state = await setup({ target: { database: "isolated" } });
  assert.equal(Object.keys(state.caseDefinitions).length, 8);
  await state.caseDefinitions["legacy-status-denied"]({ request: async () => ({ status: 403 }) });
  await state.cleanup(); assert.equal(cleaned, true);
});

test("orchestrator fails closed for missing scenarios or unexpected responses", async () => {
  const setup = createKycHttpGateFixtureOrchestrator({ createFixture: async () => ({ scenarios: {}, cleanup: async () => {} }), request: async () => ({ status: 200 }) });
  const state = await setup({ target: {} });
  await assert.rejects(() => state.caseDefinitions["wrong-company-denied"]({}), /Missing synthetic scenario/);
});
