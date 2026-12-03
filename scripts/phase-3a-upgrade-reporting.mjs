export const ASSERTION_STATES = Object.freeze(["PASS", "FAIL", "BLOCKED", "NOT RUN"]);
export function overallMilestoneAStatus(results = [], scope = null) {
  if (scope) results = results.filter((result) => result.scope === scope);
  if (!results.length || results.some((result) => !ASSERTION_STATES.includes(result.status))) return "FAIL";
  if (results.some((result) => result.status === "FAIL")) return "FAIL";
  if (results.some((result) => result.status === "BLOCKED" || result.status === "NOT RUN")) return "BLOCKED";
  return "PASS";
}
export function acceptanceReport(results = [], evidence = {}) {
  const required = results.some((result) => result.scope) ? results.filter((result) => result.scope === "A1") : results;
  const status = overallMilestoneAStatus(required);
  return { status, exitCode: status === "PASS" ? 0 : 1, assertions: results, evidence, productionUpgradeAccepted: false };
}
