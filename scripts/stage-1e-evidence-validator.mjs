import path from "node:path";
import { fileURLToPath } from "node:url";
import { STAGE_1E_CASES } from "./stage-1e-accounting-acceptance.mjs";
import { STAGE_1E_ASSERTION_IDS, STAGE_1E_ROUTE_IDS } from "./stage-1e-accounting-contract.mjs";

function exact(actual, expected, label) {
  if (!Array.isArray(actual) || actual.length !== expected.length || new Set(actual).size !== actual.length || actual.some((id) => !expected.includes(id))) throw new Error(`${label} is not the exact canonical set`);
}

export function validateStage1eEvidence(evidence = {}, target = {}) {
  if (!evidence.plan?.identity || evidence.plan.identity.runId !== target.runId || evidence.plan.identity.container !== target.container || evidence.plan.identity.database !== target.database) throw new Error("Evidence plan identity does not match the current run target");
  if (evidence.plan.identity.ownershipLabel !== `eazinvoice.stage1e.run=${target.runId}`) throw new Error("Evidence ownership label does not match the current run");
  if (!evidence.target?.owned || evidence.target.runId !== target.runId || evidence.target.container !== target.container || evidence.target.database !== target.database || evidence.target.ownershipLabel !== evidence.plan.identity.ownershipLabel) throw new Error("Provisioned target evidence does not match the current run");
  const stages = new Map((evidence.stages || []).map((stage) => [stage.stage, stage]));
  const http = stages.get("httpAccounting")?.output?.results;
  const httpIds = Object.keys(http || {}); exact(httpIds, STAGE_1E_CASES, "HTTP evidence");
  if (httpIds.some((id) => !http[id] || ![200, 201].includes(Number(http[id].status)))) throw new Error("HTTP evidence contains a failed or incomplete case");
  const assertions = stages.get("postgresAssertions")?.output?.checks || [];
  exact(assertions.map((check) => check.name), STAGE_1E_ASSERTION_IDS, "PostgreSQL evidence");
  if (assertions.some((check) => check.status !== "PASS")) throw new Error("PostgreSQL evidence contains a failed assertion");
  const routes = stages.get("preflight")?.output?.routeCoverage || [];
  exact(routes.map((route) => route.caseId), STAGE_1E_ROUTE_IDS, "Route evidence");
  const cleanup = stages.get("cleanup")?.output;
  if (stages.get("cleanup")?.status !== "PASS" || cleanup?.verified !== true || !Array.isArray(cleanup?.remainingResources) || cleanup.remainingResources.length) throw new Error("Cleanup stage is incomplete or reports remaining resources");
  if (!Array.isArray(cleanup.removedResources) || cleanup.removedResources.some((resource) => resource.runId && resource.runId !== target.runId || resource.ownershipLabel && resource.ownershipLabel !== evidence.plan.identity.ownershipLabel)) throw new Error("Cleanup evidence contains a foreign resource");
  return { status: "STRUCTURAL_VALIDATION_PASS", finalAcceptance: false, runId: target.runId, httpCount: httpIds.length, postgresCount: assertions.length, routeCount: routes.length };
}

const isDirectCli = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isDirectCli) {
  try {
    const result = validateStage1eEvidence(JSON.parse(process.env.STAGE_1E_EVIDENCE_JSON || "null"), JSON.parse(process.env.STAGE_1E_EXPECTED_TARGET_JSON || "null"));
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch (error) {
    process.stderr.write(`Stage 1E evidence validation failed: ${error.message || error}\n`);
    process.exitCode = 1;
  }
}
