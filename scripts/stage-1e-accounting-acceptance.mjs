const PROTECTED_DATABASES = new Set(["eazinvoice", "eazinvoice_kyc_test", "eazinvoice_kyc_rls_rehearsal"]);

export const STAGE_1E_CASES = Object.freeze([
  "accounting-period-create", "opening-balance-post", "journal-post", "journal-retrieve",
  "journal-lines", "ledger-transactions", "trial-balance", "journal-reversal",
  "duplicate-reversal", "accounting-reconciliation",
]);

export function validateStage1eTarget(target = {}) {
  const database = String(target.database || "").trim();
  const container = String(target.container || "").trim();
  const runId = String(target.runId || "").trim();
  if (!/^run-[a-z0-9]+$/.test(runId)) throw new Error("Stage 1E requires a canonical run identity.");
  if (!/^eazinvoice_stage1e_[a-z0-9_]+$/.test(database) || PROTECTED_DATABASES.has(database)) throw new Error("Stage 1E target database is not disposable.");
  if (!/^eazinvoice-stage1e-[a-z0-9]+$/.test(container)) throw new Error("Stage 1E target container is not owned.");
  if (container !== `eazinvoice-stage1e-${runId.slice(4)}` || database !== `eazinvoice_stage1e_${runId.slice(4)}`) throw new Error("Stage 1E target identity mismatch.");
  if (target.production || target.existingResource) throw new Error("Stage 1E rejects production or pre-existing resources.");
  return { runId, database, container, ownershipLabel: `eazinvoice.stage1e.run=${runId}` };
}

export function validateStage1eProvisionedTarget(planTarget = {}, actual = {}) {
  const expected = validateStage1eTarget(planTarget);
  if (!actual?.owned || actual.runId !== expected.runId || actual.container !== expected.container || actual.database !== expected.database) throw new Error("Stage 1E provisioned target does not match the approved identity.");
  if (actual.ownershipLabel !== expected.ownershipLabel) throw new Error("Stage 1E provisioned target ownership label does not match the approved identity.");
  if (!Number.isInteger(Number(actual.port)) || Number(actual.port) < 1 || Number(actual.port) > 65535) throw new Error("Stage 1E provisioned target has no valid port.");
  for (const field of ["setupUser", "setupPassword", "runtimeUser", "runtimePassword", "globalStateUser", "globalStatePassword"]) if (!String(actual[field] || "").trim()) throw new Error(`Stage 1E provisioned target is missing ${field}.`);
  if (actual.production || actual.existingResource) throw new Error("Stage 1E provisioned target is not disposable.");
  return { ...expected, port: Number(actual.port) };
}

export function buildStage1ePlan(target = {}) {
  const identity = validateStage1eTarget(target);
  return {
    mode: "plan-only",
    identity,
    requireAttestation: target.requireAttestation === true,
    roles: ["setup", "eazinvoice_stage1e_global", "eazinvoice_stage1e_tenant"],
    cases: [...STAGE_1E_CASES],
    requirements: {
      explicitCompanyDataPlane: true,
      explicitGlobalStateService: true,
      noAmbientDatabaseFallback: true,
      syntheticFixturesOnly: true,
      providersDisabled: true,
      ownershipVerifiedCleanup: true,
    },
  };
}

export async function runStage1eOffline({ stages = {}, target } = {}) {
  const plan = buildStage1ePlan(target);
  const required = ["provision", "migrate", "fixture", "startServer", "executeCases", "assertPostgres", "cleanup"];
  const missing = required.filter((name) => typeof stages[name] !== "function");
  if (missing.length) throw new Error(`Stage 1E offline composition is incomplete: ${missing.join(", ")}`);
  const calls = [];
  for (const name of required.slice(0, -1)) { calls.push(name); await stages[name]({ plan, offline: true }); }
  calls.push("cleanup");
  const cleanup = await stages.cleanup({ plan, offline: true });
  if (!cleanup || cleanup.verified !== true) throw new Error("Stage 1E cleanup must return verified evidence.");
  return { plan, calls, offline: true, cleanup };
}

export { validateStage1eTarget as validateAcceptanceTarget };
