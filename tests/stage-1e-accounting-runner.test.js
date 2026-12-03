import assert from "node:assert/strict";
import test from "node:test";
import { runStage1eAccounting, validateStage1eHandlers, STAGES } from "../scripts/stage-1e-accounting-runner.mjs";
import { STAGE_1E_ROUTE_COVERAGE } from "../scripts/stage-1e-accounting-contract.mjs";

const target = { runId: "run-a1b2c3", container: "eazinvoice-stage1e-a1b2c3", database: "eazinvoice_stage1e_a1b2c3" };
const provisioned = { owned: true, runId: target.runId, container: target.container, database: target.database, port: 55432, setupUser: "postgres", setupPassword: "setup-secret", runtimeUser: "runtime", runtimePassword: "runtime-secret", globalStateUser: "global", globalStatePassword: "global-secret", ownershipLabel: `eazinvoice.stage1e.run=${target.runId}` };
const handlers = Object.fromEntries(STAGES.map((stage) => [stage, async () => stage === "provision" ? ({ target: provisioned }) : stage === "preflight" ? ({ routeCoverage: STAGE_1E_ROUTE_COVERAGE.map(([method, path, caseId]) => ({ method, path, caseId })) }) : stage === "roles" ? ({ verified: true }) : stage === "httpAccounting" ? ({ results: Object.fromEntries(["accounting-period-create", "opening-balance-post", "journal-post", "journal-retrieve", "journal-lines", "ledger-retrieve", "trial-balance", "journal-reversal", "duplicate-reversal", "accounting-reconciliation"].map((id) => [id, { status: 200 }])) }) : stage === "postgresAssertions" ? ({ checks: ["company_a_journals", "company_b_journals_visible_to_a", "financial_events_with_journals", "journal_lines_balance", "period_persisted", "company_a_balanced", "orphan_events", "orphan_lines", "reversal_uniqueness", "duplicate_postings", "event_journal_linkage", "ledger_line_retrieval"].map((name) => ({ name, status: "PASS" })) }) : stage === "concurrencyRollback" ? ({ concurrencySessions: 2, rollback: { verified: true, partialRecords: 0 } }) : ({ verified: stage === "cleanup" })]));

test("Stage 1E requires every executable lifecycle handler", () => {
  assert.throws(() => validateStage1eHandlers({}), /handlers missing/);
  assert.equal(validateStage1eHandlers(handlers), true);
});

test("dry-run validates the complete executable composition without invoking handlers", async () => {
  let invoked = false;
  const dryHandlers = Object.fromEntries(STAGES.map((stage) => [stage, async () => { invoked = true; }]));
  const result = await runStage1eAccounting({ target, handlers: dryHandlers, mode: "dry-run" });
  assert.equal(invoked, false);
  assert.equal(result.stages.length, STAGES.length);
  assert.ok(result.stages.every((stage) => stage.status === "READY"));
});

test("execution requires separate authorization and preserves cleanup failures", async () => {
  await assert.rejects(() => runStage1eAccounting({ target, handlers, mode: "execute" }), /authorization/);
  const failing = { ...handlers, migrate: async () => { throw new Error("migration failed"); }, cleanup: async () => ({ verified: false }) };
  await assert.rejects(() => runStage1eAccounting({ target, handlers: failing, mode: "execute", authorization: true }), /migration failed/);
});
