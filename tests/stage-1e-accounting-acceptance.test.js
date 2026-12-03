import assert from "node:assert/strict";
import test from "node:test";
import { buildStage1ePlan, runStage1eOffline, STAGE_1E_CASES } from "../scripts/stage-1e-accounting-acceptance.mjs";

const target = { runId: "run-a1b2c3", container: "eazinvoice-stage1e-a1b2c3", database: "eazinvoice_stage1e_a1b2c3" };

test("Stage 1E plan validates owned disposable target and complete case matrix", () => {
  const plan = buildStage1ePlan(target);
  assert.equal(plan.mode, "plan-only");
  assert.deepEqual(plan.cases, STAGE_1E_CASES);
  assert.equal(plan.requirements.noAmbientDatabaseFallback, true);
});

test("Stage 1E rejects protected or mismatched targets", () => {
  assert.throws(() => buildStage1ePlan({ ...target, database: "eazinvoice" }), /not disposable/);
  assert.throws(() => buildStage1ePlan({ ...target, container: "eazinvoice-stage1e-other" }), /identity mismatch/);
});

test("Stage 1E offline composition requires every real lifecycle stage and verified cleanup", async () => {
  const names = ["provision", "migrate", "fixture", "startServer", "executeCases", "assertPostgres"];
  const stages = Object.fromEntries(names.map((name) => [name, async () => {}]));
  stages.cleanup = async () => ({ verified: true });
  const result = await runStage1eOffline({ target, stages });
  assert.deepEqual(result.calls, [...names, "cleanup"]);
  await assert.rejects(() => runStage1eOffline({ target, stages: { cleanup: stages.cleanup } }), /incomplete/);
});
