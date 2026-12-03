import { buildStage1ePlan, STAGE_1E_CASES, validateStage1eProvisionedTarget, validateStage1eTarget } from "./stage-1e-accounting-acceptance.mjs";
import { STAGE_1E_ASSERTION_IDS, STAGE_1E_ROUTE_IDS } from "./stage-1e-accounting-contract.mjs";
import { validateStage1eTargetAttestation } from "./stage-1e-target-attestation.mjs";

const STAGES = [
  "preflight", "provision", "roles", "migrate", "fixture", "startServer",
  "httpAccounting", "postgresAssertions", "concurrencyRollback", "cleanup",
];

function result(stage, status, details = {}) { return { stage, status, ...details }; }

export function validateStage1eHandlers(handlers = {}) {
  const missing = STAGES.filter((stage) => typeof handlers[stage] !== "function");
  if (missing.length) throw new Error(`Stage 1E handlers missing: ${missing.join(", ")}`);
  return true;
}

function validateEvidence(stage, output) {
  if (!output || typeof output !== "object") throw new Error(`${stage} must return structured evidence.`);
  if (stage === "preflight") {
    const ids = (output.routeCoverage || []).map((route) => route.caseId);
    if (ids.length !== STAGE_1E_ROUTE_IDS.length || new Set(ids).size !== ids.length || ids.some((id) => !STAGE_1E_ROUTE_IDS.includes(id))) throw new Error("Stage 1E route coverage is not the exact canonical set.");
  }
  if (stage === "roles" && output.verified !== true) throw new Error("Stage 1E role verification is not proven.");
  if (stage === "postgresAssertions") {
    const ids = (output.checks || []).map((check) => check.name);
    if (ids.length !== STAGE_1E_ASSERTION_IDS.length || new Set(ids).size !== ids.length || ids.some((id) => !STAGE_1E_ASSERTION_IDS.includes(id)) || output.checks.some((c) => c.status !== "PASS")) throw new Error("Stage 1E PostgreSQL assertions are not the exact canonical set.");
  }
  if (stage === "concurrencyRollback" && (output.concurrencySessions !== 2 || output.rollback?.verified !== true)) throw new Error("Stage 1E concurrency/rollback evidence is incomplete.");
  if (stage === "httpAccounting") {
    const ids = Object.keys(output.results || {});
    if (ids.length !== STAGE_1E_CASES.length || new Set(ids).size !== ids.length || ids.some((id) => !STAGE_1E_CASES.includes(id))) throw new Error("Stage 1E HTTP accounting evidence is not the exact canonical set.");
  }
}

export async function runStage1eAccounting({ target, handlers = {}, mode = "dry-run", authorization = false } = {}) {
  const plan = buildStage1ePlan(target);
  validateStage1eHandlers(handlers);
  if (plan.requireAttestation === true && typeof handlers.attestTarget !== "function") throw new Error("Stage 1E requires the mandatory PowerShell target-attestation checkpoint.");
  if (!new Set(["dry-run", "execute"]).has(mode)) throw new Error("Stage 1E mode must be dry-run or execute.");
  if (mode === "execute" && authorization !== true) throw new Error("Stage 1E execution requires separate explicit authorization.");
  if (mode === "dry-run") return { mode, plan, stages: STAGES.map((stage) => result(stage, "READY", { executable: true })), cases: [...STAGE_1E_CASES] };

  const state = { plan, resources: [], stages: [] };
  let primaryError;
  try {
    for (const stage of STAGES.slice(0, -1)) {
      const output = await handlers[stage]({ plan, state, fixture: state.fixture, server: state.server || state.startServer, httpAccounting: state.httpAccounting, cases: STAGE_1E_CASES });
      validateEvidence(stage, output);
      if (stage === "provision") {
        validateStage1eProvisionedTarget(plan.identity, output.target || output);
        if (plan.requireAttestation === true && typeof handlers.attestTarget !== "function") {
          throw new Error("Stage 1E requires the mandatory PowerShell target-attestation checkpoint.");
        }
        if (typeof handlers.attestTarget === "function") {
          validateStage1eTargetAttestation(plan.identity, output.target || output);
          const approval = await handlers.attestTarget({ plan, target: output.target || output, state });
          if (approval?.approved !== true || approval.runId !== plan.identity.runId) throw new Error("Provisioned target approval was not independently granted for this run.");
        }
      }
      state[stage] = output;
      if (output?.target) state.target = output.target;
      if (stage === "fixture") state.fixture = output?.fixture || output;
      if (stage === "startServer") {
        state.server = output;
        if (output?.session?.token && state.fixture) state.fixture.token = output.session.token;
      }
      state.stages.push(result(stage, "PASS", { output }));
      if (output?.resources) state.resources.push(...output.resources);
    }
    state.stages.push(result("cleanup", "PENDING"));
    const cleanup = await handlers.cleanup({ plan, state, resources: state.resources });
    if (cleanup?.verified !== true) throw new Error("Stage 1E cleanup did not provide verified evidence.");
    state.stages[state.stages.length - 1] = result("cleanup", "PASS", { output: cleanup });
    return state;
  } catch (error) {
    primaryError = error;
    state.stages.push(result(state.stages.length ? "cleanup" : "preflight", "FAIL", { error: error.message }));
    try {
      const cleanup = await handlers.cleanup({ plan, state, resources: state.resources, failure: error });
      if (!cleanup?.verified) throw new Error("Cleanup verification failed.");
      error.cleanup = cleanup;
    } catch (cleanupError) {
      error.cleanupError = cleanupError.message;
    }
    throw primaryError;
  }
}

export { STAGES };
