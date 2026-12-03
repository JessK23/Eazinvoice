import test from "node:test";
import assert from "node:assert/strict";
import { createKyc4bRuntimeEntrypoint } from "../scripts/kyc-4b-runtime-entrypoint.mjs";
import { createKyc4bCleanup } from "../scripts/kyc-4b-runtime-bootstrap.mjs";

test("cleanup binding requires ownership-verified removal evidence", async () => {
  const calls = [];
  const deps = {
    execFile: async (file, args) => { calls.push([file, args]); if (args[0] === "inspect" && args[1] === "--format") return { stdout: "run-abc\n" }; if (args[0] === "inspect") { const error = new Error("No such object"); error.code = 1; error.stderr = "Error response from daemon: no such container"; throw error; } return {}; },
    createQuery: async () => async () => ({ rows: [] }), createPostgresPool: async () => ({}), createSessionAdapter: async () => ({}),
    createServerAsync: async () => ({}), createCompanyDataPlane: async () => ({}), authenticate: async () => ({}), cleanup: async () => ({}), setupConnection: () => "postgres://setup@127.0.0.1/db",
    buildScenarios: () => ({}), startServer: async () => ({})
  };
  createKyc4bRuntimeEntrypoint(deps);
  const result = await createKyc4bCleanup({ execFile: deps.execFile })({ container: "eazinvoice-kyc-4b-abc", runId: "run-abc" });
  assert.deepEqual(result.removedResources, [{ id: "eazinvoice-kyc-4b-abc", type: "container", runId: "run-abc", ownershipLabel: "eazinvoice.kyc4b.run=run-abc" }]);
  assert.ok(calls.some(([, args]) => args[0] === "rm" && args[1] === "-f"));
});
