import test from "node:test";
import assert from "node:assert/strict";
import { createHttpGateAcceptanceRunner, HTTP_KYC_GATE_CASES } from "../scripts/lib/kyc-http-gate-acceptance.mjs";

const base = {
  KYC_ISOLATED_TARGET: "true",
  KYC_ISOLATED_PG_HOST: "127.0.0.1",
  KYC_ISOLATED_PG_PORT: "55432",
  KYC_ISOLATED_PG_DATABASE: "eazinvoice_kyc_gate_isolated",
  KYC_ISOLATED_PG_USER: "eazinvoice_tenant_runtime",
  KYC_ISOLATED_PG_PASSWORD: "runtime-secret",
  KYC_ISOLATED_PG_BROKER_USER: "eazinvoice_tenant_broker",
  KYC_ISOLATED_PG_BROKER_PASSWORD: "broker-secret",
  KYC_ISOLATED_CLUSTER_ID: "cluster-27g",
  KYC_EXPECTED_CLUSTER_ID: "cluster-27g",
};

test("HTTP gate runner requires explicit isolated target and canonical cases", () => {
  const runner = createHttpGateAcceptanceRunner({ env: base, request: async () => ({ status: 200 }) });
  assert.deepEqual(runner.caseIds, HTTP_KYC_GATE_CASES);
  assert.equal(runner.target.database, base.KYC_ISOLATED_PG_DATABASE);
  assert.equal(runner.target.runtimePassword, undefined);
  assert.throws(() => createHttpGateAcceptanceRunner({ env: { ...base, DATABASE_URL: "postgres://protected" }, request: async () => ({}) }), /fallback/);
});

test("HTTP gate runner executes actual request definitions and counts results", async () => {
  const runner = createHttpGateAcceptanceRunner({ env: base, request: async (path, options) => ({ path, options, status: 409 }) });
  const definitions = Object.fromEntries(HTTP_KYC_GATE_CASES.map((id) => [id, async ({ request }) => {
    const response = await request(`/test/${id}`, { method: "POST" });
    assert.equal(response.status, 409);
    return response;
  }]));
  const report = await runner.execute(definitions);
  assert.equal(report.passed, HTTP_KYC_GATE_CASES.length);
  assert.equal(report.failed, 0);
});
