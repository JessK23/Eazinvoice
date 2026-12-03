import { readIsolatedPostgresTarget, redactIsolatedTarget } from "./isolated-postgres-target.mjs";

export const HTTP_KYC_GATE_CASES = Object.freeze([
  "legacy-status-denied",
  "pending-state-denied",
  "expired-evidence-denied",
  "invalidated-evidence-denied",
  "withdrawn-consent-denied",
  "human-decision-denied",
  "wrong-company-denied",
  "automated-provider-verified-allowed",
]);

export function createHttpGateAcceptanceRunner({ env = process.env, request, cases = HTTP_KYC_GATE_CASES } = {}) {
  const target = readIsolatedPostgresTarget(env);
  if (typeof request !== "function") throw new Error("HTTP gate runner requires an authenticated request function");
  const selectedCases = [...cases];
  if (selectedCases.length !== HTTP_KYC_GATE_CASES.length || selectedCases.some((id) => !HTTP_KYC_GATE_CASES.includes(id))) {
    throw new Error("HTTP gate case registry mismatch");
  }

  return Object.freeze({
    target: redactIsolatedTarget(target),
    caseIds: selectedCases,
    async execute(caseDefinitions) {
      if (!caseDefinitions || typeof caseDefinitions !== "object") throw new Error("HTTP gate case definitions are required");
      const results = [];
      for (const id of selectedCases) {
        const definition = caseDefinitions[id];
        if (typeof definition !== "function") throw new Error(`Missing HTTP gate case definition: ${id}`);
        try {
          const result = await definition({ request, target: redactIsolatedTarget(target) });
          results.push({ id, status: "PASS", result: result ?? null });
        } catch (error) {
          results.push({ id, status: "FAIL", error: String(error?.message || error) });
        }
      }
      return {
        target: redactIsolatedTarget(target),
        results,
        passed: results.filter((entry) => entry.status === "PASS").length,
        failed: results.filter((entry) => entry.status === "FAIL").length,
      };
    },
  });
}

export async function runHttpGateAcceptance({ env = process.env, server, request, setup, cases = HTTP_KYC_GATE_CASES } = {}) {
  const runner = createHttpGateAcceptanceRunner({ env, request, cases });
  if (!server || typeof server.listen !== "function" || typeof server.close !== "function") {
    throw new Error("HTTP gate runner requires a real application server");
  }
  let setupState;
  try {
    if (typeof setup !== "function") throw new Error("HTTP gate runner requires synthetic fixture setup");
    setupState = await setup({ target: runner.target });
    const report = await runner.execute(setupState.caseDefinitions);
    if (report.failed > 0) {
      const failed = report.results.filter((entry) => entry.status === "FAIL").map((entry) => `${entry.id}: ${entry.error}`).join("; ");
      throw new Error(`HTTP gate acceptance failed: ${failed}`);
    }
    return { ...report, setup: setupState.summary || null };
  } finally {
    if (setupState?.cleanup && typeof setupState.cleanup === "function") await setupState.cleanup();
  }
}
