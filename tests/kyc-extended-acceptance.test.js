import assert from "node:assert/strict";
import test from "node:test";
import { KYC_EXTENDED_CASES, evaluateExtendedResults, extendedAcceptanceInventory, runConcurrentDecisionOrchestration } from "../scripts/kyc-extended-acceptance.mjs";

test("KYC-09 through KYC-20 inventory is complete and preserves catalog IDs", () => {
  assert.deepEqual(KYC_EXTENDED_CASES.map(([id]) => id), Array.from({ length: 12 }, (_, i) => `KYC-${String(i + 9).padStart(2, "0")}`));
  assert.equal(extendedAcceptanceInventory().filter((entry) => entry.status === "blocked").length, 2);
});

test("extended result aggregation rejects incomplete, duplicate and blocked outcomes", () => {
  const blocked = extendedAcceptanceInventory().map(({ id }) => ({ id, status: "PASS" }));
  assert.equal(evaluateExtendedResults(blocked).status, "INCOMPLETE");
  assert.equal(evaluateExtendedResults(blocked.slice(0, -1)).exitCode, 1);
  assert.equal(evaluateExtendedResults([...blocked.slice(0, -1), blocked[0]]).exitCode, 1);
  assert.equal(evaluateExtendedResults(blocked.map((entry, index) => index === 10 ? { ...entry, status: "BLOCKED" } : entry)).exitCode, 1);
});

test("concurrency orchestration requires genuine overlap and exposes timeout", async () => {
  let arrived = 0;
  const result = await runConcurrentDecisionOrchestration({ first: async (barrier) => { arrived += 1; await barrier(); return "a"; }, second: async (barrier) => { arrived += 1; await barrier(); return "b"; } });
  assert.equal(arrived, 2);
  assert.equal(result.status, "OBSERVED");
  const timeout = await runConcurrentDecisionOrchestration({ barrierTimeoutMs: 10, first: async (barrier) => { await barrier(); }, second: async () => "b" });
  assert.equal(timeout.status, "BLOCKED");
});
