import test from "node:test";
import assert from "node:assert/strict";
import { runHttpGateAcceptance, HTTP_KYC_GATE_CASES } from "../scripts/lib/kyc-http-gate-acceptance.mjs";

const env = {
  KYC_ISOLATED_TARGET: "true", KYC_ISOLATED_PG_HOST: "127.0.0.1", KYC_ISOLATED_PG_PORT: "55433",
  KYC_ISOLATED_PG_DATABASE: "eazinvoice_kyc_gate_3b", KYC_ISOLATED_PG_USER: "eazinvoice_tenant_runtime",
  KYC_ISOLATED_PG_PASSWORD: "runtime-secret", KYC_ISOLATED_PG_BROKER_USER: "eazinvoice_tenant_broker",
  KYC_ISOLATED_PG_BROKER_PASSWORD: "broker-secret", KYC_ISOLATED_CLUSTER_ID: "cluster-3b", KYC_EXPECTED_CLUSTER_ID: "cluster-3b",
};

function fakeServer() { return { listen(_port, callback) { callback?.(); }, close(callback) { callback?.(); } }; }

test("runtime runner requires real server, fixture setup and cleanup", async () => {
  let cleaned = false;
  const server = fakeServer();
  const report = await runHttpGateAcceptance({
    env,
    server,
    request: async () => ({ status: 409 }),
    setup: async () => ({
      summary: { synthetic: true },
      caseDefinitions: Object.fromEntries(HTTP_KYC_GATE_CASES.map((id) => [id, async () => ({ id })])),
      cleanup: async () => { cleaned = true; },
    }),
  });
  assert.equal(report.passed, HTTP_KYC_GATE_CASES.length);
  assert.equal(report.failed, 0);
  assert.equal(cleaned, true);
});

test("runtime runner cleans up after a failed case", async () => {
  let cleaned = false;
  await assert.rejects(() => runHttpGateAcceptance({
    env,
    server: fakeServer(),
    request: async () => ({ status: 500 }),
    setup: async () => ({
      caseDefinitions: Object.fromEntries(HTTP_KYC_GATE_CASES.map((id, index) => [id, async () => { if (index === 2) throw new Error("fixture failure"); }])),
      cleanup: async () => { cleaned = true; },
    }),
  }), /fixture failure/);
  assert.equal(cleaned, true);
});
