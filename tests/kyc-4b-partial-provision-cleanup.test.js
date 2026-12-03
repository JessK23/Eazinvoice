import test from "node:test";
import assert from "node:assert/strict";
import { runKyc4bRuntime } from "../scripts/lib/kyc-4b-runtime-runner.mjs";

test("cleanup receives registered target metadata when provisioning fails before return", async () => {
  const calls = [];
  await assert.rejects(() => runKyc4bRuntime({
    provision: async ({ registerResource }) => { registerResource({ id: "eazinvoice-kyc-4b-second", type: "container", runId: "run-second" }); throw new Error("readiness failed"); },
    migrate: async () => ({}), fixture: async () => ({}), startServer: async () => ({}), authenticate: async () => ({ request: async () => ({}) }), executeCases: async () => ({ passed: 0, results: [] }), assertPostgres: async () => ({ passed: false }),
    cleanup: async (state) => { calls.push(state.resources); return { removedResources: [{ id: "eazinvoice-kyc-4b-second", type: "container" }] }; },
  }), /readiness failed/);
  assert.deepEqual(calls, [[{ id: "eazinvoice-kyc-4b-second", type: "container", runId: "run-second" }]]);
});
