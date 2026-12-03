import assert from "node:assert/strict";
import test from "node:test";
import { PHASE_6A_CASES, acceptancePlan, requireExplicitDisposableTarget } from "../scripts/phase-6a-acceptance-contract.mjs";

test("Phase 6A acceptance registry is unique and fail-closed", () => {
  assert.ok(PHASE_6A_CASES.length >= 20);
  assert.equal(new Set(PHASE_6A_CASES).size, PHASE_6A_CASES.length);
  assert.equal(acceptancePlan().every((entry) => entry.status === "NOT RUN"), true);
});

test("Phase 6A rejects ambient or protected PostgreSQL targets", () => {
  assert.throws(() => requireExplicitDisposableTarget({}), /incomplete/i);
  const base = { host: "127.0.0.1", port: 55442, database: "eaz_phase6a", runtimeRole: "eazinvoice_tenant_runtime", brokerRole: "eazinvoice_tenant_broker", dataDirectory: "C:/temp/eaz-phase6a", runId: "phase6a-test" };
  assert.equal(requireExplicitDisposableTarget(base).port, 55442);
  assert.throws(() => requireExplicitDisposableTarget({ ...base, port: 5432 }), /protected/i);
  assert.throws(() => requireExplicitDisposableTarget({ ...base, connectionString: "ambient" }), /ambient/i);
});
