import path from "node:path";
import { pathToFileURL } from "node:url";
import { getTargetProfile, redactedEvidence, verifyManifest, validateTargetIdentity, verifyImageDigest } from "./phase-3a-upgrade-rehearsal.mjs";
import { createRecoveryBaselineCapability } from "./phase-3a-upgrade-executor.mjs";
import { createDockerRuntime, createPostgresRuntime } from "./phase-3a-upgrade-runtime.mjs";
import { createPostgresRecoveryAdapters } from "./phase-3a-recovery-adapters.mjs";
import fs from "node:fs/promises";
import { loadR2Credentials } from "./phase-3a-recovery-r2-credentials.mjs";
import { readR2Authorization, claimR2Authorization, baselineScopeHash, recoveryR2PlanFingerprint, assertCanonicalR2AuthorizationPath, assertNoR2ReparsePath } from "./phase-3a-recovery-r2-authorization.mjs";
import { validateR2CredentialAcl, validateR2AuthorizationAcl, validateR2AuthorizationDirectory } from "./phase-3a-recovery-r2-acl-gate.mjs";

export const RECOVERY_R2_TARGET_ID = "phase3a-recovery-r2";
export const RECOVERY_R2_IMAGE = "postgres@sha256:31ba9c94a03ada9988f2bb493a22a75eef3a185884533e5cdbcd498ea835b08f";
export const RECOVERY_R2_SCOPE = "RECOVERY_R2_BASELINE";

export function requireRecoveryR2Authorization(argv = process.argv, env = process.env) {
  if (!argv.includes("--execute-recovery") || !argv.includes("--authorize-recovery-r2")) throw new Error("Recovery R2 execution requires --execute-recovery and --authorize-recovery-r2");
  if (env.PHASE3A_RECOVERY_EXECUTION_APPROVED !== "true" || env.PHASE3A_EXECUTION_APPROVED === "true") throw new Error("Recovery R2 authorization is invalid or ambiguous");
  if (env.PHASE3A_TARGET_ID !== RECOVERY_R2_TARGET_ID) throw new Error("Recovery R2 must be explicitly selected");
  if (env.DATABASE_URL) throw new Error("Ambient DATABASE_URL is forbidden");
  if (!env.PHASE3A_RECOVERY_SECRET_FILE || path.basename(env.PHASE3A_RECOVERY_SECRET_FILE) !== ".env.phase3a-recovery-r2") throw new Error("Recovery R2 secret file is required");
}

export function assertRecoveryR2Target(target = getTargetProfile(RECOVERY_R2_TARGET_ID)) {
  validateTargetIdentity(target);
  if (target.targetId !== RECOVERY_R2_TARGET_ID || target.host !== "127.0.0.1" || String(target.port) !== "55496" || target.database !== "eazinvoice_phase3a_recovery_r2" || target.image !== RECOVERY_R2_IMAGE) throw new Error("Recovery R2 target identity mismatch");
  return target;
}

export async function createRecoveryR2Capability({ argv = process.argv, env = process.env, target = getTargetProfile(RECOVERY_R2_TARGET_ID), repositoryRoot = process.cwd() } = {}) {
  requireRecoveryR2Authorization(argv, env);
  const selected = assertRecoveryR2Target(target);
  verifyImageDigest(selected.image);
  const rows = await verifyManifest(repositoryRoot);
  return { target: selected, rows, capability: createRecoveryBaselineCapability({ argv, env, target: selected, rows: rows.filter((row) => row.phase === "baseline"), recoveryId: "r2" }) };
}

async function writeR2Evidence(repositoryRoot, target, record) {
  const dir = path.resolve(repositoryRoot, target.evidenceDir);
  await fs.mkdir(dir, { recursive: true });
  const filename = `${record.assertion || "recovery"}-${new Date().toISOString().replaceAll(/[:.]/g, "-")}.json`;
  const output = path.join(dir, filename);
  const safe = redactedEvidence({ label: "RECOVERY_R2_BASELINE", productionUpgradeAccepted: false, target, ...record });
  await fs.writeFile(output, JSON.stringify(safe, null, 2), { encoding: "utf8", flag: "wx" });
  return target.evidenceDir + "/" + filename;
}

export async function runAuthorizedRecoveryR2({ repositoryRoot = process.cwd(), target = getTargetProfile(RECOVERY_R2_TARGET_ID), image = RECOVERY_R2_IMAGE, observedImageDigest = image, connectionString, secretFile, docker, pgModule, recoveryAdapters } = {}) {
  const argv = process.argv;
  const env = process.env;
  requireRecoveryR2Authorization(argv, env);
  const selected = assertRecoveryR2Target(target);
  verifyImageDigest(observedImageDigest);
  const rows = await verifyManifest(repositoryRoot);
  const baseline = rows.filter((row) => row.phase === "baseline");
  const capability = createRecoveryBaselineCapability({ argv, env, target: selected, rows: baseline, recoveryId: "r2" });
  if (connectionString) throw new Error("External R2 connection strings are forbidden; use the approved credential file");
  const credentialFile = secretFile || path.resolve(repositoryRoot, ".env.phase3a-recovery-r2");
  const credentials = await loadR2Credentials(credentialFile);
  await validateR2CredentialAcl({ repositoryRoot, secretFile: credentialFile });
  const authorizationFile = env.PHASE3A_R2_AUTHORIZATION_FILE;
  if (!authorizationFile) throw new Error("PHASE3A_R2_AUTHORIZATION_FILE is required");
  assertCanonicalR2AuthorizationPath(authorizationFile);
  await assertNoR2ReparsePath(authorizationFile);
  const authorization = await readR2Authorization(authorizationFile, { expectedScopeHash: baselineScopeHash(baseline), expectedPlanFingerprint: recoveryR2PlanFingerprint(selected, baseline, image), imageDigest: image });
  await validateR2AuthorizationDirectory({ repositoryRoot, authorizationDirectory: path.dirname(authorizationFile), operatorSid: authorization.approvedBySid });
  await validateR2AuthorizationAcl({ repositoryRoot, authorizationFile, operatorSid: authorization.approvedBySid });
  if (authorization.expiresAt <= Date.now()) throw new Error("R2 authorization has expired before claim");
  const claimedAuthorization = await claimR2Authorization(authorizationFile, authorization);
  const evidenceDir = path.resolve(repositoryRoot, selected.evidenceDir);
  if (await fs.stat(evidenceDir).catch(() => null) === null) throw new Error("R2 evidence directory is required before mutation");
  if ((await fs.readdir(evidenceDir)).length !== 0) throw new Error("R2 evidence directory must be empty before execution");
  const dockerRuntime = createDockerRuntime({ target: selected, image, secretFile: credentialFile, docker });
  await dockerRuntime.preflight();
  await dockerRuntime.create();
  const postgresRuntime = createPostgresRuntime({ connectionString, connectionConfig: connectionString ? undefined : credentials, target: selected, observedImageDigest: image, repositoryRoot, pgModule, migrationPurpose: RECOVERY_R2_SCOPE, authorizationCapability: { ...capability, authorizationId: claimedAuthorization.id } });
  const adapters = recoveryAdapters || createPostgresRecoveryAdapters({ pool: postgresRuntime.pool, target: selected, migrationExecutor: postgresRuntime.createMigrationExecutor() });
  if (typeof adapters.runRollback !== "function" || typeof adapters.runPartialState !== "function") throw new Error("Recovery R2 PostgreSQL adapters are required");
  const evidence = { target: selected, purpose: RECOVERY_R2_SCOPE, authorizationId: claimedAuthorization.id, manifestCount: rows.length, baselineCount: baseline.length, stages: [], failures: [] };
  try {
    await postgresRuntime.createFreshDatabase(); evidence.stages.push("fresh-target");
    await postgresRuntime.executeBaseline(); evidence.stages.push("baseline-migrations");
    const assertions = [];
    assertions.push(await adapters.runRollback({ pool: postgresRuntime.pool, target: selected })); evidence.stages.push("UPG-06");
    assertions.push(await adapters.runPartialState({ pool: postgresRuntime.pool, target: selected })); evidence.stages.push("UPG-07");
    const status = assertions.every((result) => result.status === "PASS") ? "PASS" : "FAIL";
    const result = { status, exitCode: status === "PASS" ? 0 : 1, assertions, evidence };
    await writeR2Evidence(repositoryRoot, selected, { assertion: "overall", ...result });
    return result;
  } catch (error) {
    evidence.failures.push({ message: error.message, sqlstate: error.code || null });
    await writeR2Evidence(repositoryRoot, selected, { assertion: "failure", status: "FAIL", failures: evidence.failures });
    return { status: "FAIL", exitCode: 1, evidence };
  } finally { await postgresRuntime.close(); }
}

export async function main(argv = process.argv, env = process.env) {
  const target = getTargetProfile(env.PHASE3A_TARGET_ID || RECOVERY_R2_TARGET_ID);
  if (argv.includes("--recovery-r2-cli-probe")) {
    const rows = await verifyManifest(process.cwd());
    if (target.targetId !== RECOVERY_R2_TARGET_ID) throw new Error("Recovery R2 CLI probe requires the explicitly selected Recovery R2 target");
    console.log(JSON.stringify(redactedEvidence({ status: "CLI_PROBE", target, migrationCount: rows.length, execution: "NOT_RUN", recovery: "R2_ONLY" }), null, 2));
    return;
  }
  requireRecoveryR2Authorization(argv, env);
  const result = await runAuthorizedRecoveryR2({ target, repositoryRoot: process.cwd(), image: RECOVERY_R2_IMAGE, observedImageDigest: RECOVERY_R2_IMAGE, secretFile: env.PHASE3A_RECOVERY_SECRET_FILE });
  console.log(JSON.stringify(redactedEvidence(result), null, 2));
  process.exitCode = result.exitCode;
}

export function isMainEntrypoint(argv1 = process.argv[1]) { return argv1 !== undefined && import.meta.url === pathToFileURL(path.resolve(argv1)).href; }
if (isMainEntrypoint()) main().catch((error) => { console.error(`Recovery R2 runner failed: ${error.message}`); process.exitCode = 1; });
