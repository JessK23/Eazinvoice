import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { getTargetProfile, validateTargetIdentity, verifyImageDigest, verifyManifest, redactedEvidence } from "./phase-3a-upgrade-rehearsal.mjs";
import { createDockerRuntime, createPostgresRuntime } from "./phase-3a-upgrade-runtime.mjs";
import { createPostgresRecoveryAdapters } from "./phase-3a-recovery-adapters.mjs";
import { createRecoveryBaselineCapability } from "./phase-3a-upgrade-executor.mjs";

export const RECOVERY_TARGET_ID = "phase3a-recovery-r1";
export const RECOVERY_IMAGE = "postgres@sha256:31ba9c94a03ada9988f2bb493a22a75eef3a185884533e5cdbcd498ea835b08f";

export function requireRecoveryAuthorization(argv = process.argv, env = process.env) {
  if (!argv.includes("--execute-recovery") || !argv.includes("--authorize-recovery-r1")) throw new Error("Recovery execution requires --execute-recovery and --authorize-recovery-r1");
  if (env.PHASE3A_RECOVERY_EXECUTION_APPROVED !== "true") throw new Error("PHASE3A_RECOVERY_EXECUTION_APPROVED=true is required");
  if (env.PHASE3A_TARGET_ID !== RECOVERY_TARGET_ID) throw new Error("Recovery R1 must be explicitly selected");
  if (env.DATABASE_URL) throw new Error("Ambient DATABASE_URL is forbidden");
  if (!env.PHASE3A_RECOVERY_SECRET_FILE || path.basename(env.PHASE3A_RECOVERY_SECRET_FILE) !== ".env.phase3a-recovery-r1") throw new Error("Recovery R1 secret file is required");
}

export function assertRecoveryTarget(target = getTargetProfile(RECOVERY_TARGET_ID)) {
  validateTargetIdentity(target);
  if (target.targetId !== RECOVERY_TARGET_ID || target.host !== "127.0.0.1" || String(target.port) !== "55495" || target.database !== "eazinvoice_phase3a_recovery_r1" || target.image !== RECOVERY_IMAGE) throw new Error("Recovery R1 target identity mismatch");
  return target;
}

export async function writeRecoveryEvidence(repositoryRoot, target, record) {
  assertRecoveryTarget(target);
  const dir = path.resolve(repositoryRoot, target.evidenceDir);
  await fs.mkdir(dir, { recursive: true });
  const filename = `${record.assertion || "recovery"}-${new Date().toISOString().replaceAll(/[:.]/g, "-")}.json`;
  const evidencePath = path.join(dir, filename);
  const safe = redactedEvidence({ label: "A1_SMOKE_TEST_ONLY", productionUpgradeAccepted: false, target, ...record });
  await fs.writeFile(evidencePath, JSON.stringify(safe, null, 2), { encoding: "utf8", flag: "wx" });
  return target.evidenceDir + "/" + filename;
}

export async function runAuthorizedRecovery({ repositoryRoot = process.cwd(), target, image = RECOVERY_IMAGE, observedImageDigest, connectionString, secretFile, docker, pgModule, recoveryAdapters } = {}) {
  requireRecoveryAuthorization();
  const selected = assertRecoveryTarget(target || getTargetProfile(RECOVERY_TARGET_ID));
  verifyImageDigest(observedImageDigest || image);
  const rows = await verifyManifest(repositoryRoot);
  const authorizationCapability = createRecoveryBaselineCapability({ argv: process.argv, env: process.env, target: selected, rows: rows.filter((row) => row.phase === "baseline") });
  if (!connectionString || !secretFile) throw new Error("Explicit Recovery R1 connection and secret file are required");
  const dockerRuntime = createDockerRuntime({ target: selected, image, secretFile, docker });
  await dockerRuntime.preflight();
  await dockerRuntime.create();
  const postgresRuntime = createPostgresRuntime({ connectionString, target: selected, observedImageDigest: image, repositoryRoot, pgModule, migrationPurpose: "RECOVERY_R1_BASELINE", authorizationCapability });
  const adapters = recoveryAdapters || createPostgresRecoveryAdapters({ pool: postgresRuntime.pool, target: selected });
  if (typeof adapters.runRollback !== "function" || typeof adapters.runPartialState !== "function") throw new Error("Recovery PostgreSQL adapters are required; refusing to simulate UPG-06/UPG-07");
  const evidence = { target: selected, manifestCount: rows.length, stages: [], failures: [] };
  try {
    await postgresRuntime.createFreshDatabase(); evidence.stages.push("fresh-target");
    await postgresRuntime.executeBaseline(); evidence.stages.push("baseline-migrations");
    const results = [];
    results.push(await adapters.runRollback({ pool: postgresRuntime.pool, target: selected }));
    await writeRecoveryEvidence(repositoryRoot, selected, { assertion: "UPG-06", status: results.at(-1).status, result: results.at(-1) }); evidence.stages.push("UPG-06");
    results.push(await adapters.runPartialState({ pool: postgresRuntime.pool, target: selected }));
    await writeRecoveryEvidence(repositoryRoot, selected, { assertion: "UPG-07", status: results.at(-1).status, result: results.at(-1) }); evidence.stages.push("UPG-07");
    const status = results.every((result) => result.status === "PASS") ? "PASS" : "FAIL";
    const result = { status, exitCode: status === "PASS" ? 0 : 1, assertions: results, evidence };
    await writeRecoveryEvidence(repositoryRoot, selected, { assertion: "overall", ...result });
    return result;
  } catch (error) {
    evidence.failures.push({ message: error.message, sqlstate: error.code || null });
    await writeRecoveryEvidence(repositoryRoot, selected, { assertion: "failure", status: "FAIL", failures: evidence.failures });
    return { status: "FAIL", exitCode: 1, evidence };
  } finally { await postgresRuntime.close(); }
}

export async function main(argv = process.argv, env = process.env) {
  const target = getTargetProfile(env.PHASE3A_TARGET_ID || RECOVERY_TARGET_ID);
  if (argv.includes("--recovery-cli-probe")) {
    if (target.targetId !== RECOVERY_TARGET_ID) throw new Error("Recovery CLI probe requires Recovery R1");
    const rows = await verifyManifest(process.cwd());
    console.log(JSON.stringify(redactedEvidence({ status: "CLI_PROBE", target, migrationCount: rows.length, execution: "NOT_RUN", recovery: "R1_ONLY" }), null, 2)); return;
  }
  requireRecoveryAuthorization(argv, env);
  const connectionString = env.PHASE3A_RECOVERY_CONNECTION_STRING;
  if (!connectionString) throw new Error("PHASE3A_RECOVERY_CONNECTION_STRING is required");
  const result = await runAuthorizedRecovery({ target, repositoryRoot: process.cwd(), image: RECOVERY_IMAGE, observedImageDigest: RECOVERY_IMAGE, connectionString, secretFile: env.PHASE3A_RECOVERY_SECRET_FILE });
  console.log(JSON.stringify(redactedEvidence(result), null, 2));
  process.exitCode = result.exitCode;
}

export function isMainEntrypoint(argv1 = process.argv[1]) { return argv1 !== undefined && import.meta.url === pathToFileURL(path.resolve(argv1)).href; }
if (isMainEntrypoint()) main().catch((error) => { console.error(`Recovery R1 runner failed: ${error.message}`); process.exitCode = 1; });
