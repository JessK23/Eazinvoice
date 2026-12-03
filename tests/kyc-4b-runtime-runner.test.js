import test from "node:test";
import assert from "node:assert/strict";
import { runKyc4bRuntime } from "../scripts/lib/kyc-4b-runtime-runner.mjs";
import { HTTP_KYC_GATE_CASES } from "../scripts/lib/kyc-http-gate-acceptance.mjs";

function stages(events) {
  return { provision: async ({ registerResource }) => { events.push("provision"); registerResource({ id: "container-1", type: "container" }); return { owned: true, cleanup: async () => {} }; }, migrate: async () => { events.push("migrate"); return { applied: true }; }, fixture: async () => { events.push("fixture"); return {}; }, startServer: async () => { events.push("server"); return {}; }, authenticate: async () => { events.push("auth"); return { request: async () => ({}) }; }, executeCases: async () => { events.push("http"); return { passed: HTTP_KYC_GATE_CASES.length, results: HTTP_KYC_GATE_CASES.map((id) => ({ id, status: "PASS" })) }; }, assertPostgres: async () => { events.push("postgres"); return { passed: true }; }, cleanup: async ({ resources }) => { events.push("cleanup"); return { removedResources: resources }; } };
}

test("runtime runner executes all stages and cleanup", async () => {
  const events = []; const result = await runKyc4bRuntime(stages(events));
  assert.equal(result.status, "PASS"); assert.deepEqual(events, ["provision", "migrate", "fixture", "server", "auth", "http", "postgres", "cleanup"]);
});

test("runtime runner cleans up after a failed stage", async () => {
  const events = []; const ops = stages(events); ops.executeCases = async () => { events.push("http"); throw new Error("case failed"); };
  await assert.rejects(() => runKyc4bRuntime(ops), /case failed/); assert.equal(events.at(-1), "cleanup");
});

test("runtime runner fails closed for incomplete stages and cleanup failure", async () => {
  await assert.rejects(() => runKyc4bRuntime({}), /requires provision/);
  const ops = stages([]); ops.cleanup = async () => { throw new Error("cleanup failure"); };
  await assert.rejects(() => runKyc4bRuntime(ops), /cleanup failed/);
});
