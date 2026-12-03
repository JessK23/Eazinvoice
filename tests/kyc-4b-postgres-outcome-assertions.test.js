import test from "node:test";
import assert from "node:assert/strict";
import { assertKyc4bPostgresOutcomes } from "../scripts/lib/kyc-4b-postgres-outcome-assertions.mjs";
import { HTTP_KYC_GATE_CASES } from "../scripts/lib/kyc-http-gate-acceptance.mjs";

function fixtures() {
  return Object.fromEntries(HTTP_KYC_GATE_CASES.map((id) => [id, { caseId: `case-${id}`, businessId: "biz-a", expectedStatus: 201 }]));
}

test("R22 independently asserts all eight HTTP outcomes against PostgreSQL rows", async () => {
  const scenarios = fixtures();
  const httpResults = HTTP_KYC_GATE_CASES.map((id, index) => ({ id, status: 201, payload: { status: index === 7 ? "active" : "kyc_pending" } }));
  const queries = [];
  const result = await assertKyc4bPostgresOutcomes({ scenarios, httpResults, query: async (sql, params) => { queries.push({ sql, params }); return { rows: [{ current_verification_state: params[0] === "case-automated-provider-verified-allowed" ? "verified" : "pending", valid_evidence_count: params[0] === "case-automated-provider-verified-allowed" ? 1 : 0, current_decision_id: null, subscription_status: "pending" }] }; } });
  assert.equal(result.asserted, 8); assert.equal(queries.length, 8); assert.ok(queries[0].sql.includes("kyc_evidence"));
});

test("R22 fails closed for incomplete or mismatched results", async () => {
  await assert.rejects(() => assertKyc4bPostgresOutcomes({ query: async () => ({ rows: [] }), scenarios: {}, httpResults: [] }), /All eight/);
  await assert.rejects(() => assertKyc4bPostgresOutcomes({ query: async () => ({ rows: [] }), scenarios: fixtures(), httpResults: HTTP_KYC_GATE_CASES.slice(0, 7).map((id) => ({ id, status: 201, payload: { status: "kyc_pending" } })) }), /All eight HTTP/);
});
