import { createStage1eExecution } from "./stage-1e-accounting-bindings.mjs";
import { createStage1eAccountingDependencies } from "./stage-1e-accounting-bootstrap.mjs";
import { createDependencies as createKycDependencies } from "./kyc-4b-runtime-bootstrap.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir, unlink } from "node:fs/promises";
import { createStage1eWatchdog, writeStage1eHeartbeat } from "./stage-1e-watchdog.mjs";
import { writeStage1eRunRecord, transitionJournal } from "./stage-1e-recovery.mjs";

export function createStage1eRuntime({ target, dependencies = {} } = {}) {
  const supplied = createStage1eAccountingDependencies({ target, Pool: dependencies.Pool });
  return createStage1eExecution({ ...supplied, ...dependencies });
}

export async function createStage1eRuntimeAsync({ target, dependencies = {} } = {}) {
  const kyc = await createKycDependencies();
  let provisionedTarget = target;
  const accounting = createStage1eAccountingDependencies({ targetResolver: () => provisionedTarget, Pool: dependencies.Pool });
  const requestFromServer = (server) => async (path, options = {}) => {
    if (!server?.server?.address?.()) throw new Error("Stage 1E application server is not listening.");
    const port = server.server.address().port;
    const response = await fetch(`http://127.0.0.1:${port}${path}`, options);
    const payload = await response.json().catch(() => null);
    return { status: response.status, payload };
  };
  const startServer = async (options) => {
    const started = await kyc.startServer({ ...options, acceptanceMode: "stage-1e-accounting", legacyFinancialStoreGuard: true });
    const session = await kyc.authenticate({ server: started, fixture: { core: options.core, scenarios: options.core?.scenarios || {} } });
    const request = requestFromServer(started);
    return { ...started, request, session, postgresPool: options.postgresPool, globalStatePool: options.globalStatePool };
  };
  const provision = async (options) => {
    const identity = options?.plan?.identity;
    if (!identity) throw new Error("Stage 1E provisioning requires the approved plan identity.");
    const stateDir = process.env.STAGE_1E_STATE_DIR;
    if (!stateDir) throw new Error("Stage 1E durable state directory required before provisioning.");
    const persistOwnershipIntent = async (record) => {
      const current = await import("./stage-1e-journal-integrity.mjs").then(({ readJournalRecord }) => readJournalRecord(stateDir, record.runId));
      if (!current) await writeStage1eRunRecord(stateDir, { runId: record.runId, container: record.id, database: identity.database, ownershipLabel: record.ownershipLabel, status: "INITIALIZING", actor: "node-runtime" });
      return { persisted: true };
    };
    const output = await kyc.handlers.provision({ ...options, runId: identity.runId, databaseName: identity.database, containerName: identity.container, ownershipLabel: identity.ownershipLabel, persistOwnershipIntent, requireDurableIntent: true });
    if (!output?.target) throw new Error("Stage 1E provisioning did not return a target.");
    provisionedTarget = output.target;
    return output;
  };
  const attestTarget = async ({ plan, target: actual }) => {
    const approvalFile = process.env.STAGE_1E_APPROVAL_FILE;
    const attestationFile = process.env.STAGE_1E_ATTESTATION_FILE;
    if (!approvalFile || !attestationFile) throw new Error("Stage 1E approval checkpoint is not configured.");
    const { readFile, writeFile } = await import("node:fs/promises");
    await writeFile(attestationFile, JSON.stringify({ runId: actual.runId, container: actual.container, database: actual.database, ownershipLabel: actual.ownershipLabel, port: actual.port, postgresVersion: actual.postgresVersion, owned: actual.owned, production: actual.production, existingResource: actual.existingResource }), { mode: 0o600 });
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      try {
        const approval = JSON.parse(await readFile(approvalFile, "utf8"));
        if (approval.approved === true && approval.runId === plan.identity.runId && approval.ownershipLabel === actual.ownershipLabel) return approval;
        throw new Error("Stage 1E approval does not match the provisioned target.");
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    throw new Error("Stage 1E target-attestation approval timed out.");
  };
  const merged = {
    ...kyc,
    ...accounting,
    ...dependencies,
    execFile: dependencies.execFile || kyc.execFile,
    createServerAsync: dependencies.createServerAsync || kyc.createServerAsync,
    authenticate: kyc.authenticate,
    startServer,
    provision,
    attestTarget,
  };
  return createStage1eExecution(merged);
}

const isDirectCli = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isDirectCli) {
  const target = JSON.parse(process.env.STAGE_1E_TARGET_JSON || "null");
  if (!target) throw new Error("STAGE_1E_TARGET_JSON is required.");
  const mode = process.env.STAGE_1E_MODE || "dry-run";
  const authorization = process.env.STAGE_1E_RUNTIME_AUTHORIZATION === "true";
  const stateDir = process.env.STAGE_1E_STATE_DIR || path.join(process.env.LOCALAPPDATA || process.cwd(), "EazInvoiceStage1E");
  await mkdir(stateDir, { recursive: true });
  const journalFile = path.join(stateDir, `${target.runId}.json`);
  const heartbeatFile = process.env.STAGE_1E_HEARTBEAT_FILE || path.join(stateDir, `${target.runId}.heartbeat.json`);
  const parentPid = Number(process.env.STAGE_1E_PARENT_PID || 0) || undefined;
  const parentStartTime = process.env.STAGE_1E_PARENT_START_TIME || undefined;
  await transitionJournal(stateDir, target.runId, "ACTIVE", "node-runtime");
  await writeStage1eHeartbeat(heartbeatFile, { runId: target.runId, parentPid, parentStartTime, status: "ACTIVE" });
  const heartbeatTimer = setInterval(() => writeStage1eHeartbeat(heartbeatFile, { runId: target.runId, parentPid, parentStartTime, status: "ACTIVE" }).catch(() => {}), 1000);
  heartbeatTimer.unref?.();
  let supervisionLost = null;
  const lost = new Promise((_, reject) => { supervisionLost = reject; });
  const watchdog = createStage1eWatchdog({ heartbeatFile, parentPid, parentStartTime, timeoutMs: 5000, onLost: async (event) => {
    await transitionJournal(stateDir, target.runId, "ABANDONED", "watchdog", { reason: event.reason });
    supervisionLost(new Error(`Stage 1E supervisor lost: ${event.reason}`));
  }});
  try {
    const execution = await createStage1eRuntimeAsync({ target });
    const run = execution({ target, mode, authorization });
    const result = await Promise.race([run, lost]);
    const cleanupStage = result?.stages?.find((stage) => stage.stage === "cleanup");
    if (cleanupStage?.output?.verified !== true) throw new Error("Stage 1E runtime did not complete its cleanup attempt.");
    await transitionJournal(stateDir, target.runId, "CLEANUP_PENDING", "node-runtime");
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch (error) {
    const current = await import("./stage-1e-journal-integrity.mjs").then(({ readJournalRecord }) => readJournalRecord(stateDir, target.runId));
    if (current && current.status !== "CLEANED") await transitionJournal(stateDir, target.runId, "ABANDONED", "node-runtime", { reason: error.message });
    throw error;
  } finally {
    watchdog.stop(); clearInterval(heartbeatTimer);
    await unlink(heartbeatFile).catch(() => {});
  }
}
