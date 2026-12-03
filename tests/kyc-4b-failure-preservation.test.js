import test from "node:test";
import assert from "node:assert/strict";
import { runKyc4bRuntime } from "../scripts/lib/kyc-4b-runtime-runner.mjs";

test("primary provisioning failure is preserved when no resource was created", async () => {
  await assert.rejects(() => runKyc4bRuntime({ provision: async () => { throw new Error("docker unavailable"); }, migrate: async () => ({}), fixture: async () => ({}), startServer: async () => ({}), authenticate: async () => ({ request: async () => ({}) }), executeCases: async () => ({ passed: 0, results: [] }), assertPostgres: async () => ({ passed: false }), cleanup: async () => ({ removedResources: [] }) }), /docker unavailable/);
});
