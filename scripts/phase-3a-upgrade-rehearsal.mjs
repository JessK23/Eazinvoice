import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";
import manifest from "./phase-3a-upgrade-manifest.json" with { type: "json" };
import { BASELINE_FIXTURE_PLAN, BLOCKED_MILESTONE_A_CASES, FIXTURE_INSERT_STEPS, validateFixtureScheduling } from "./phase-3a-upgrade-fixtures.mjs";
import { acceptanceReport } from "./phase-3a-upgrade-reporting.mjs";

export const PROPOSED_TARGET = Object.freeze({ targetId: "phase3a-upgrade-rehearsal-1", host: "127.0.0.1", port: "55492", database: "eazinvoice_phase3a_upgrade_rehearsal", container: "eazinvoice-phase3a-upgrade-rehearsal-1", volume: "eazinvoice-phase3a-upgrade-data-1", network: "eazinvoice-phase3a-upgrade-net-1", image: "postgres@sha256:31ba9c94a03ada9988f2bb493a22a75eef3a185884533e5cdbcd498ea835b08f", secretFile: ".env.phase3a-a1", evidenceDir: "evidence/phase3a-upgrade-rehearsal-1" });
export const TARGET_PROFILES = Object.freeze({
  "phase3a-recovery-r2": Object.freeze({ targetId: "phase3a-recovery-r2", host: "127.0.0.1", port: "55496", database: "eazinvoice_phase3a_recovery_r2", container: "phase3a-recovery-r2", volume: "eazinvoice-phase3a-recovery-data-r2", network: "eazinvoice-phase3a-recovery-net-r2", image: PROPOSED_TARGET.image, secretFile: ".env.phase3a-recovery-r2", evidenceDir: "evidence/phase3a-recovery-r2" }),
  [PROPOSED_TARGET.targetId]: PROPOSED_TARGET,
  "phase3a-upgrade-rehearsal-2": Object.freeze({ targetId: "phase3a-upgrade-rehearsal-2", host: "127.0.0.1", port: "55493", database: "eazinvoice_phase3a_upgrade_rehearsal_2", container: "eazinvoice-phase3a-upgrade-rehearsal-2", volume: "eazinvoice-phase3a-upgrade-data-2", network: "eazinvoice-phase3a-upgrade-net-2", image: PROPOSED_TARGET.image, secretFile: ".env.phase3a-a1-2", evidenceDir: "evidence/phase3a-upgrade-rehearsal-2" })
  ,"phase3a-upgrade-rehearsal-3": Object.freeze({ targetId: "phase3a-upgrade-rehearsal-3", host: "127.0.0.1", port: "55494", database: "eazinvoice_phase3a_upgrade_rehearsal_3", container: "eazinvoice-phase3a-upgrade-rehearsal-3", volume: "eazinvoice-phase3a-upgrade-data-3", network: "eazinvoice-phase3a-upgrade-net-3", image: PROPOSED_TARGET.image, secretFile: ".env.phase3a-a1-3", evidenceDir: "evidence/phase3a-upgrade-rehearsal-3" })
  ,"phase3a-recovery-r1": Object.freeze({ targetId: "phase3a-recovery-r1", host: "127.0.0.1", port: "55495", database: "eazinvoice_phase3a_recovery_r1", container: "eazinvoice-phase3a-recovery-r1", volume: "eazinvoice-phase3a-recovery-data-r1", network: "eazinvoice-phase3a-recovery-net-r1", image: PROPOSED_TARGET.image, secretFile: ".env.phase3a-recovery-r1", evidenceDir: "evidence/phase3a-recovery-r1" })
});
const protectedPorts = new Set(["5432", "55441", "55482", "55483", "55484", "55485", "55486", "55487", "55488", "55489", "55490"]);

export function entries() { return [...manifest.baseline, ...manifest.upgrade]; }
export function assertExecutionGate() { if (process.env.PHASE3A_EXECUTION_APPROVED !== "true") throw new Error("Phase 3A execution requires separate explicit authorization"); }
export function verifyImageDigest(observedDigest) { if (String(observedDigest || "") !== PROPOSED_TARGET.image) throw new Error("PostgreSQL image digest mismatch"); return true; }
export function getTargetProfile(targetId = process.env.PHASE3A_TARGET_ID || PROPOSED_TARGET.targetId) { const target = TARGET_PROFILES[targetId]; if (!target) throw new Error("Target is not explicitly allowlisted"); return target; }
export function validateTargetIdentity(target = PROPOSED_TARGET, expected = getTargetProfile(target?.targetId)) {
  for (const key of Object.keys(expected)) if (String(target?.[key] ?? "") !== String(expected[key])) throw new Error(`Target identity mismatch: ${key}`);
  return true;
}
export function validateManifest(repositoryRoot, target = PROPOSED_TARGET) {
  validateTargetIdentity(target);
  if (!target || target.host !== "127.0.0.1" || protectedPorts.has(String(target.port))) throw new Error("Refusing non-disposable or protected target");
  if (process.env.DATABASE_URL) throw new Error("Ambient DATABASE_URL is forbidden");
  const all = entries();
  if (all.length !== 45 || new Set(all.map(([file]) => file)).size !== 45) throw new Error("Manifest must contain exactly 45 unique files");
  if (manifest.excluded.some((file) => all.some(([name]) => name === file))) throw new Error("Excluded candidate is present");
  return all.map(([file, sha256], index) => ({ index: index + 1, file, sha256, phase: index < manifest.baseline.length ? "baseline" : "upgrade", path: path.join(repositoryRoot, "database", "migrations", file) }));
}
export async function verifyManifest(repositoryRoot) {
  const rows = validateManifest(repositoryRoot);
  const migrationsDir = path.join(repositoryRoot, "database", "migrations");
  const actualFiles = (await fs.readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();
  const expectedFiles = rows.map((row) => row.file).sort();
  const unexpected = actualFiles.filter((file) => !expectedFiles.includes(file) && !manifest.excluded.includes(file));
  if (unexpected.length) throw new Error(`Unexpected migration files present: ${unexpected.join(", ")}`);
  for (const row of rows) {
    const bytes = await fs.readFile(row.path);
    const actual = crypto.createHash("sha256").update(bytes).digest("hex");
    if (actual !== row.sha256) throw new Error(`Checksum mismatch: ${row.file}`);
  }
  return rows;
}
export function redactedEvidence(value) { return JSON.parse(JSON.stringify(value, (key, item) => /pass(word)?|secret|token|database_url|connection|string/i.test(key) ? (item ? "[REDACTED]" : item) : item)); }
export function acceptancePlan() { return { executable: ["UPG-01","UPG-02","UPG-03","UPG-04","UPG-05","UPG-06","UPG-07","UPG-08","UPG-09","UPG-10","UPG-11","UPG-12","UPG-13","UPG-14","UPG-15","UPG-16","UPG-17","UPG-18","UPG-19","UPG-24","UPG-25","UPG-26"], blocked: BLOCKED_MILESTONE_A_CASES }; }
export function validateFixturePlan(appliedMigrationNumber, stage) { return FIXTURE_INSERT_STEPS.filter((step) => step.stage === stage).every((step) => validateFixtureScheduling(step, appliedMigrationNumber)); }
export async function executeRehearsal(deps = {}) {
  if (deps.authorized !== true) throw new Error("Rehearsal execution requires separate explicit authorization");
  assertExecutionGate();
  validateTargetIdentity(deps.target);
  const rows = await verifyManifest(deps.repositoryRoot || process.cwd());
  if (typeof deps.createBaseline !== "function" || typeof deps.captureSnapshot !== "function" || typeof deps.applyMigration !== "function" || typeof deps.insertFixtures !== "function" || typeof deps.runAssertions !== "function") throw new Error("Incomplete rehearsal dependencies");
  const evidence = { target, order: [], snapshots: [], failures: [] };
  try {
    await deps.createBaseline(); evidence.order.push("baseline");
    await deps.insertFixtures("baseline"); evidence.order.push("baseline-fixtures");
    evidence.snapshots.push(await deps.captureSnapshot("before-upgrade"));
    for (const row of rows.filter((entry) => entry.phase === "upgrade")) {
      await deps.applyMigration(row); evidence.order.push(row.file);
      const number = Number(row.file.slice(0, 3));
      if (number === 38 || number === 44) { validateFixturePlan(number, number === 38 ? "after038" : "after044"); await deps.insertFixtures(number === 38 ? "after038" : "after044"); evidence.order.push(number === 38 ? "after038-fixtures" : "after044-fixtures"); }
    }
    evidence.snapshots.push(await deps.captureSnapshot("after-upgrade"));
    const results = await deps.runAssertions({ rows, evidence });
    return acceptanceReport(results, evidence);
  } catch (error) {
    evidence.failures.push({ message: error.message, sqlstate: error.code || null });
    return acceptanceReport([{ id: "REHEARSAL", status: "FAIL", error: error.message, sqlstate: error.code || null }], evidence);
  }
}
export async function runA1Rehearsal(deps = {}) {
  if (deps.authorized !== true) throw new Error("A1 execution requires separate explicit authorization");
  assertExecutionGate(); const target = deps.target || PROPOSED_TARGET; validateTargetIdentity(target); const rows = await verifyManifest(deps.repositoryRoot || process.cwd());
  for (const name of ["createFreshDatabase", "executeBaseline", "insertBaselineFixtures", "captureSnapshot", "executeUpgrade", "insertBoundaryFixtures", "compareSnapshots", "runA1Assertions"]) if (typeof deps[name] !== "function") throw new Error(`Missing A1 dependency: ${name}`);
  const evidence = { label: "A1_SMOKE_TEST_ONLY", target, stages: [], failures: [] };
  try { await deps.createFreshDatabase(); evidence.stages.push("fresh-target"); await deps.executeBaseline(rows.filter((row) => row.phase === "baseline")); evidence.stages.push("baseline-migrations"); await deps.insertBaselineFixtures(); evidence.stages.push("baseline-fixtures"); const baseline = await deps.captureSnapshot("baseline"); evidence.stages.push("baseline-snapshot"); await deps.executeUpgrade(rows.filter((row) => row.phase === "upgrade")); evidence.stages.push("upgrade-migrations"); await deps.insertBoundaryFixtures(); evidence.stages.push("boundary-fixtures"); const postUpgrade = await deps.captureSnapshot("post-upgrade"); evidence.stages.push("post-upgrade-snapshot"); await deps.compareSnapshots(baseline, postUpgrade); evidence.stages.push("preservation-comparison"); const assertions = await deps.runA1Assertions({ rows, baseline, postUpgrade, evidence }); return acceptanceReport(assertions, evidence); } catch (error) { evidence.failures.push({ message: error.message, sqlstate: error.code || null }); return acceptanceReport([{ id: "A1", status: "FAIL", error: error.message, sqlstate: error.code || null }], evidence); }
}
export async function main() {
  const selectedTarget = getTargetProfile();
  if (process.argv.includes("--recovery-cli-probe")) {
    const rows = await verifyManifest(process.cwd());
    if (selectedTarget.targetId !== "phase3a-recovery-r1") throw new Error("Recovery CLI probe requires the explicitly selected Recovery R1 target");
    console.log(JSON.stringify(redactedEvidence({ status: "CLI_PROBE", target: selectedTarget, migrationCount: rows.length, execution: "NOT_RUN", recovery: "R1_ONLY" }), null, 2));
    return;
  }
  if (process.argv.includes("--cli-probe")) {
    const rows = await verifyManifest(process.cwd());
    console.log(JSON.stringify(redactedEvidence({ status: "CLI_PROBE", target: selectedTarget, migrationCount: rows.length, execution: "NOT_RUN" }), null, 2));
    return;
  }
  if (process.argv.includes("--execute")) {
    assertExecutionGate();
    if (!process.argv.includes("--authorize-a1")) throw new Error("A1 execution requires --authorize-a1");
    const { runAuthorizedA1 } = await import("./phase-3a-upgrade-runtime.mjs");
    const connectionString = process.env.PHASE3A_CONNECTION_STRING;
    const secretFile = process.env.PHASE3A_SECRET_FILE;
    if (!connectionString) throw new Error("PHASE3A_CONNECTION_STRING is required and must not be ambient DATABASE_URL");
    if (!secretFile) throw new Error("PHASE3A_SECRET_FILE is required");
    if (path.basename(secretFile) !== selectedTarget.secretFile) throw new Error("Credential file does not belong to selected target");
    const result = await runAuthorizedA1({ target: selectedTarget, image: selectedTarget.image, repositoryRoot: process.cwd(), connectionString, secretFile, observedImageDigest: selectedTarget.image });
    console.log(JSON.stringify(redactedEvidence(result), null, 2));
    process.exitCode = result.exitCode;
    return;
  }
  const repositoryRoot = process.cwd();
  const rows = await verifyManifest(repositoryRoot);
  console.log(JSON.stringify(redactedEvidence({ status: "PLAN_ONLY", target: PROPOSED_TARGET, migrations: rows, fixtures: BASELINE_FIXTURE_PLAN, acceptance: acceptancePlan(), excluded: manifest.excluded }), null, 2));
}
export function isMainEntrypoint(argv1 = process.argv[1]) {
  return argv1 !== undefined && import.meta.url === pathToFileURL(path.resolve(argv1)).href;
}
if (isMainEntrypoint()) {
  main().catch((error) => {
    console.error(`A1 runner failed: ${error.message}`);
    process.exitCode = 1;
  });
}
