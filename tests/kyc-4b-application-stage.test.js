import test from "node:test";
import assert from "node:assert/strict";
import { buildKyc4bScenarioFixtures, startKyc4bApplication } from "../scripts/lib/kyc-4b-application-stage.mjs";
import { HTTP_KYC_GATE_CASES } from "../scripts/lib/kyc-http-gate-acceptance.mjs";

const core = { runId: "r20", userId: "kyc4b_r20_user", businessId: "kyc4b_r20_business", otherBusinessId: "kyc4b_r20_other" };

test("scenario fixtures bind all eight cases to R19 core identities", () => {
  const fixtures = buildKyc4bScenarioFixtures({ core });
  assert.deepEqual(Object.keys(fixtures), HTTP_KYC_GATE_CASES);
  assert.equal(fixtures["wrong-company-denied"].businessId, core.otherBusinessId);
  assert.equal(fixtures["automated-provider-verified-allowed"].actorType, "AUTOMATED_SERVICE");
  assert.equal(fixtures["expired-evidence-denied"].evidence, "expired");
});

test("application stage requires owned target and explicit dependencies", async () => {
  await assert.rejects(() => startKyc4bApplication({ createServerAsync: async () => ({}), core, runId: "r20" }), /ownership/);
  await assert.rejects(() => startKyc4bApplication({ createServerAsync: async () => ({}), target: { owned: true, runId: "r20" }, core, runId: "r20" }), /explicit/);
});

test("application stage starts real factory with acceptance dependencies and scenarios", async () => {
  let options;
  const server = { listen() {}, close() {} };
  const result = await startKyc4bApplication({ createServerAsync: async (received) => { options = received; return server; }, target: { owned: true, runId: "r20" }, core, runId: "r20", postgresPool: {}, globalStateService: {}, companyDataPlane: {}, sessionAdapter: {} });
  assert.equal(options.acceptanceMode, "kyc-4b"); assert.equal(Object.keys(result.scenarios).length, 8); assert.equal(result.server, server);
});
