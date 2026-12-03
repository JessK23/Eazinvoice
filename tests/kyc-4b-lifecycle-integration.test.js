import test from "node:test";
import assert from "node:assert/strict";
import { runKyc4bRuntime } from "../scripts/lib/kyc-4b-runtime-runner.mjs";
import { HTTP_KYC_GATE_CASES } from "../scripts/lib/kyc-http-gate-acceptance.mjs";

const stages = (failAt = null) => { const order = []; const resources = [{ id: "run-container", type: "container", runId: "run-1" }]; const fn = (name, value = {}) => async () => { order.push(name); if (failAt === name) throw new Error(`${name} failed`); return value; }; return { order, resources, provision: async ({ registerResource }) => { order.push("provision"); registerResource(resources[0]); return { owned: true, cleanup: true, runId: "run-1", database: "eazinvoice_kyc_4b_1", container: "run-container" }; }, migrate: fn("migrate", {}), fixture: fn("fixture", {}), startServer: fn("startServer", {}), authenticate: fn("authenticate", { request: async () => ({}) }), executeCases: fn("executeCases", { passed: 8, results: HTTP_KYC_GATE_CASES.map((id) => ({ id, status: "PASS" })) }), assertPostgres: fn("assertPostgres", { passed: true }), cleanup: async (state) => { order.push("cleanup"); return { removedResources: state.resources }; } }; };

test("integrated lifecycle invokes all stages and cleanup", async () => { const h = stages(); const result = await runKyc4bRuntime(h); assert.equal(result.status, "PASS"); assert.deepEqual(h.order, ["provision", "migrate", "fixture", "startServer", "authenticate", "executeCases", "assertPostgres", "cleanup"]); });
test("integrated lifecycle reports the first failing stage and still cleans up", async () => { const h = stages("fixture"); await assert.rejects(() => runKyc4bRuntime(h), /\[fixture\] fixture failed/); assert.deepEqual(h.order, ["provision", "migrate", "fixture", "cleanup"]); });
