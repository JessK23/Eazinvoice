import test from "node:test";
import assert from "node:assert/strict";
import { assertKyc4bSchemaReady } from "../scripts/lib/kyc-4b-schema-readiness.mjs";

const names = ["kyc_verification_cases", "kyc_consents", "kyc_provider_attempts", "kyc_evidence", "kyc_decisions", "kyc_provider_events"];
test("schema readiness passes with canonical KYC tables, columns and RLS", async () => {
  const result = await assertKyc4bSchemaReady({ query: async (sql) => sql.includes("information_schema.tables") ? { rows: names.map((table_name) => ({ table_name })) } : sql.includes("information_schema.columns") ? { rows: [{ table_name: "kyc_verification_cases", column_name: "id" }, { table_name: "kyc_verification_cases", column_name: "user_id" }, { table_name: "kyc_verification_cases", column_name: "business_id" }, { table_name: "kyc_evidence", column_name: "case_id" }, { table_name: "kyc_decisions", column_name: "case_id" }] } : { rows: names.map((tablename) => ({ tablename, policyname: `${tablename}_read` })) } });
  assert.equal(result.migration, "042_kyc_authoritative_verification");
});
test("schema readiness fails before fixture insertion when KYC tables are missing", async () => {
  await assert.rejects(() => assertKyc4bSchemaReady({ query: async () => ({ rows: [] }) }), /missing tables/);
});

test("pending-state fixture uses pending_review database state", async () => {
  const source = await import("../scripts/lib/kyc-4b-application-stage.mjs");
  const scenarios = source.buildKyc4bScenarioFixtures({ core: { runId: "r", userId: "u", businessId: "b", otherBusinessId: "c" } });
  assert.equal(scenarios["pending-state-denied"].currentVerificationState, "pending_review");
  assert.equal(scenarios["pending-state-denied"].state, "pending");
});
