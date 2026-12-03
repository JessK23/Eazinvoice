import test from "node:test";
import assert from "node:assert/strict";
import { runKyc4bRuntime } from "../scripts/lib/kyc-4b-runtime-runner.mjs";
import { HTTP_KYC_GATE_CASES } from "../scripts/lib/kyc-http-gate-acceptance.mjs";

test("R23 invokes every runtime stage in order and passes HTTP results to PostgreSQL assertions", async () => {
  const order = [];
  const resources = [{ id: "r23-container", type: "container" }];
  const result = await runKyc4bRuntime({
    provision: async ({ registerResource }) => { order.push("provision"); registerResource(resources[0]); return { owned: true, cleanup: true }; },
    migrate: async () => { order.push("migrate"); return { applied: true }; },
    fixture: async () => { order.push("fixture"); return { scenarios: true }; },
    startServer: async () => { order.push("startServer"); return {}; },
    authenticate: async () => { order.push("authenticate"); return { request: async () => ({ status: 201, payload: { status: "active" } }) }; },
    executeCases: async () => { order.push("executeCases"); return { passed: 8, results: HTTP_KYC_GATE_CASES.map((id) => ({ id, status: "PASS" })) }; },
    assertPostgres: async ({ httpResults }) => { order.push("assertPostgres"); assert.equal(httpResults.length, 8); return { passed: true }; },
    cleanup: async () => { order.push("cleanup"); return { removedResources: resources }; },
  });
  assert.equal(result.status, "PASS");
  assert.deepEqual(order, ["provision", "migrate", "fixture", "startServer", "authenticate", "executeCases", "assertPostgres", "cleanup"]);
});

test("R23 rejects a missing stage before provisioning", async () => {
  await assert.rejects(() => runKyc4bRuntime({}), /requires provision stage/);
});
