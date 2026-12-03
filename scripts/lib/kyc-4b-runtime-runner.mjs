import { HTTP_KYC_GATE_CASES } from "./kyc-http-gate-acceptance.mjs";

export async function runKyc4bRuntime({ provision, migrate, fixture, startServer, authenticate, executeCases, assertPostgres, cleanup } = {}) {
  const stages = { provision, migrate, fixture, startServer, authenticate, executeCases, assertPostgres, cleanup };
  for (const [name, fn] of Object.entries(stages)) if (typeof fn !== "function") throw new Error(`KYC-4B runtime requires ${name} stage`);
  let state = { resources: [] };
  let cleanupError = null;
  let primaryError = null;
  let successResult = null;
  let currentStage = "preflight";
  const runStage = async (name, fn) => { currentStage = name; try { return await fn(); } catch (error) { const wrapped = new Error(`[${name}] ${error.message || error}`); wrapped.stage = name; wrapped.cause = error; throw wrapped; } };
  try {
    state.target = await runStage("provision", () => provision({ isolated: true, syntheticOnly: true, registerResource(resource) { if (!resource?.id || !resource?.type) throw new Error("Provisioned resource registration requires id and type"); state.resources.push({ ...resource }); } }));
    if (!state.target?.owned || !state.target?.cleanup) throw new Error("Provision stage must return owned target cleanup");
    state.migrations = await runStage("migrate", () => migrate({ target: state.target }));
    state.fixture = await runStage("fixture", () => fixture({ target: state.target, migrations: state.migrations }));
    state.server = await runStage("startServer", () => startServer({ target: state.target, fixture: state.fixture, acceptanceMode: "kyc-4b" }));
    state.session = await runStage("authenticate", () => authenticate({ server: state.server, fixture: state.fixture }));
    if (!state.session?.request) throw new Error("Authentication stage returned no request function");
    state.http = await runStage("executeCases", () => executeCases({ request: state.session.request, fixture: state.fixture, caseIds: HTTP_KYC_GATE_CASES }));
    const reported = state.http?.results || [];
    const ids = reported.map((entry) => entry?.id);
    if (!state.http || state.http.passed !== HTTP_KYC_GATE_CASES.length || ids.length !== HTTP_KYC_GATE_CASES.length || new Set(ids).size !== HTTP_KYC_GATE_CASES.length || [...ids].sort().join("|") !== [...HTTP_KYC_GATE_CASES].sort().join("|") || reported.some((entry) => entry.status !== "PASS")) throw new Error("KYC-4B did not report exactly eight unique passing canonical HTTP cases");
    state.postgres = await runStage("assertPostgres", () => assertPostgres({ target: state.target, fixture: state.fixture, httpResults: state.http.results, http: state.http }));
    if (state.postgres?.passed !== true) throw new Error("PostgreSQL assertions did not pass");
    successResult = { status: "PASS", cases: state.http, postgres: state.postgres };
  } catch (error) {
    primaryError = error;
    state.failure = { stage: error.stage || currentStage, message: error.message || String(error), resourceCount: state.resources.length, target: state.target ? { runId: state.target.runId, database: state.target.database, container: state.target.container } : null };
  } finally {
    try {
      const cleanupResult = await runStage("cleanup", () => cleanup(state));
      const removed = cleanupResult?.removedResources;
      if (!Array.isArray(removed) || state.resources.some((resource) => !removed.some((entry) => entry?.id === resource.id && entry?.type === resource.type))) throw new Error("Cleanup did not prove removal of every owned resource");
    } catch (error) { cleanupError = error; }
  }
  if (primaryError && cleanupError) { const error = new Error(`${primaryError.message || primaryError}; KYC-4B cleanup failed: ${cleanupError.message || cleanupError}`); error.primary = primaryError; error.cleanup = cleanupError; throw error; }
  if (primaryError) throw primaryError;
  if (cleanupError) throw new Error(`KYC-4B cleanup failed: ${cleanupError.message || cleanupError}`);
  return successResult;
}
