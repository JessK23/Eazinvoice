import test from "node:test";
import assert from "node:assert/strict";
import { getTargetProfile, validateTargetIdentity } from "../scripts/phase-3a-upgrade-rehearsal.mjs";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runRollbackRecoveryTest, runPartialStateRecoveryTest } from "../scripts/phase-3a-recovery-harness.mjs";
import { requireRecoveryAuthorization, assertRecoveryTarget, writeRecoveryEvidence, isMainEntrypoint } from "../scripts/phase-3a-recovery-execution.mjs";
import { createPostgresRecoveryAdapters } from "../scripts/phase-3a-recovery-adapters.mjs";
import { createRecoveryBaselineCapability, validateMigrationAuthorization } from "../scripts/phase-3a-upgrade-executor.mjs";
import { SQL_ASSERTION_IMPLEMENTATIONS } from "../scripts/phase-3a-upgrade-assertions.mjs";

const target = getTargetProfile("phase3a-upgrade-rehearsal-3");
const recoveryTarget = getTargetProfile("phase3a-recovery-r1");
function client() { const calls = []; return { calls, query: async (sql) => { calls.push(sql); if (sql === "SELECT 1 / 0") throw Object.assign(new Error("division by zero"), { code: "22012" }); return { rows: [] }; } }; }

test("rollback evidence requires authorization, final-state verification and no ledger success", async () => {
  const c = client(); const result = await runRollbackRecoveryTest({ client: c, target, authorized: true, execute: true, setup: async () => {}, mutate: async () => {}, captureState: async () => ({ ledger: [] }) });
  assert.equal(result.status, "PASS"); assert.equal(result.sqlstate, "22012"); assert.equal(result.ledgerEntryCreated, false); assert.deepEqual(c.calls, ["BEGIN", "SELECT 1 / 0", "ROLLBACK"]);
  await assert.rejects(() => runRollbackRecoveryTest({ client: c, target, authorized: false, execute: true, setup: async () => {}, mutate: async () => {}, captureState: async () => ({}) }), /authorization/);
});

test("rollback evidence rejects a changed final state", async () => {
  let state = 0; await assert.rejects(() => runRollbackRecoveryTest({ client: client(), target, authorized: true, execute: true, setup: async () => {}, mutate: async () => { state++; }, captureState: async () => ({ state: state++ }) }), /final-state/);
});

test("partial-state evidence requires a detected incomplete migration and preserves SQLSTATE", async () => {
  const result = await runPartialStateRecoveryTest({ target, authorized: true, execute: true, captureCheckpoint: async () => ({ ledger: ["001"] }), applyInterruptedStep: async () => { throw Object.assign(new Error("controlled failure"), { code: "23514" }); }, verifyState: async () => ({ ledgerMarkedComplete: false, incompleteMigrationUndetected: false }) });
  assert.equal(result.status, "PASS"); assert.equal(result.sqlstate, "23514");
  await assert.rejects(() => runPartialStateRecoveryTest({ target, authorized: true, execute: true, captureCheckpoint: async () => ({}), applyInterruptedStep: async () => {}, verifyState: async () => ({}) }), /interruption/);
});

test("UPG-06 and UPG-07 cannot pass with incomplete or missing evidence", async () => {
  await assert.rejects(() => SQL_ASSERTION_IMPLEMENTATIONS["UPG-06"]({ context: {} }), /rollback evidence/);
  await assert.rejects(() => SQL_ASSERTION_IMPLEMENTATIONS["UPG-07"]({ context: { partialStateEvidence: { status: "PASS" } } }), /partial-state evidence/);
  const rollback = { status: "PASS", rollbackConfirmed: true, finalStateVerified: true, ledgerEntryCreated: false };
  const partial = { status: "PASS", partialStateDetected: true, ledgerMarkedComplete: false };
  assert.deepEqual(await SQL_ASSERTION_IMPLEMENTATIONS["UPG-06"]({ context: { rollbackEvidence: rollback } }), rollback);
  assert.deepEqual(await SQL_ASSERTION_IMPLEMENTATIONS["UPG-07"]({ context: { partialStateEvidence: partial } }), partial);
});

test("Recovery R1 is exact, loopback-only and independently probed", () => {
  assert.equal(recoveryTarget.port, "55495"); assert.equal(recoveryTarget.database, "eazinvoice_phase3a_recovery_r1"); assert.doesNotThrow(() => validateTargetIdentity(recoveryTarget));
  assert.throws(() => validateTargetIdentity({ ...recoveryTarget, port: "55492" }), /identity mismatch/);
  const result = spawnSync(process.execPath, ["scripts/phase-3a-upgrade-rehearsal.mjs", "--recovery-cli-probe"], { encoding: "utf8", env: { ...process.env, PHASE3A_TARGET_ID: "phase3a-recovery-r1", DATABASE_URL: undefined } });
  assert.equal(result.status, 0); const payload = JSON.parse(result.stdout); assert.equal(payload.status, "CLI_PROBE"); assert.equal(payload.target.targetId, "phase3a-recovery-r1"); assert.equal(payload.execution, "NOT_RUN"); assert.equal(payload.recovery, "R1_ONLY");
});

test("Recovery probe rejects implicit A1 selection", () => {
  const result = spawnSync(process.execPath, ["scripts/phase-3a-upgrade-rehearsal.mjs", "--recovery-cli-probe"], { encoding: "utf8", env: { ...process.env, PHASE3A_TARGET_ID: undefined, DATABASE_URL: undefined } });
  assert.notEqual(result.status, 0); assert.match(result.stderr, /Recovery CLI probe requires/);
});

test("Recovery execution has independent authorization and exact target gates", () => {
  const env = { PHASE3A_RECOVERY_EXECUTION_APPROVED: "true", PHASE3A_TARGET_ID: "phase3a-recovery-r1", PHASE3A_RECOVERY_SECRET_FILE: ".env.phase3a-recovery-r1" };
  assert.doesNotThrow(() => requireRecoveryAuthorization(["node", "runner", "--execute-recovery", "--authorize-recovery-r1"], env));
  assert.throws(() => requireRecoveryAuthorization(["node", "runner", "--execute", "--authorize-a1"], env), /Recovery execution requires/);
  assert.throws(() => assertRecoveryTarget({ ...recoveryTarget, database: "wrong" }), /identity mismatch/);
  assert.equal(isMainEntrypoint("scripts/phase-3a-recovery-execution.mjs"), true);
});

test("Recovery evidence is redacted and non-overwriting", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "phase3a-recovery-test-"));
  const first = await writeRecoveryEvidence(root, recoveryTarget, { assertion: "offline-test", status: "BLOCKED", password: "hidden", connectionString: "hidden" });
  assert.match(first, /evidence\\phase3a-recovery-r1\\offline-test-|evidence\/phase3a-recovery-r1\/offline-test-/); const content = await fs.readFile(path.join(root, first), "utf8"); assert.doesNotMatch(content, /hidden/); assert.match(content, /REDACTED/);
});

test("concrete PostgreSQL adapters use independent verification and preserve SQLSTATE", async () => {
  const calls = []; const pool = { connect: async () => { const client = { query: async (sql) => { calls.push(`client:${sql}`); if (sql === "SELECT 1 / 0") throw Object.assign(new Error("division"), { code: "22012" }); return { rows: [] }; }, release: () => calls.push("release") }; return client; }, query: async (sql) => { calls.push(`pool:${sql}`); if (sql.includes("current_database")) return { rows: [{ database: "eazinvoice_phase3a_recovery_r1", role: "admin", version: "PostgreSQL 17.0", host: "127.0.0.1", port: 5432 }] }; if (sql.includes("pg_namespace")) return { rows: [] }; if (sql.includes("pg_class")) return { rows: [] }; if (sql.includes("to_regclass")) return { rows: [{ relation: "public.eazinvoice_migrations" }] }; if (sql.includes("migration_name")) return { rows: [] }; if (sql.includes("count(*)")) return { rows: [{ count: 0 }] }; throw new Error(`unexpected query: ${sql}`); } };
  const adapters = createPostgresRecoveryAdapters({ pool, target: recoveryTarget });
  const rollback = await adapters.runRollback(); assert.equal(rollback.status, "PASS"); assert.equal(rollback.sqlstate, "22012"); assert.equal(rollback.independentVerification, true); assert.ok(calls.some((call) => call === "client:BEGIN")); assert.ok(calls.some((call) => call.includes("CREATE TEMP TABLE phase3a_r1_rollback_probe"))); assert.ok(calls.some((call) => call === "client:ROLLBACK")); assert.ok(calls.includes("release"));
  const partial = await adapters.runPartialState(); assert.equal(partial.status, "PASS"); assert.equal(partial.sqlstate, "22012"); assert.equal(partial.partialStateDetected, true);
});

test("Recovery R1 capability authorizes only the exact baseline scope", () => {
  const old = { target: process.env.PHASE3A_TARGET_ID, recovery: process.env.PHASE3A_RECOVERY_EXECUTION_APPROVED, a1: process.env.PHASE3A_EXECUTION_APPROVED };
  const rows = [...Array.from({ length: 25 }, (_, index) => ({ file: `${String(index + 1).padStart(3, "0")}_migration.sql` })), { file: "006_compliance_engine_foundation.sql" }];
  process.env.PHASE3A_TARGET_ID = "phase3a-recovery-r1"; process.env.PHASE3A_RECOVERY_EXECUTION_APPROVED = "true"; delete process.env.PHASE3A_EXECUTION_APPROVED;
  try {
    const capability = createRecoveryBaselineCapability({ argv: ["node", "recovery", "--execute-recovery", "--authorize-recovery-r1"], env: process.env, target: recoveryTarget, rows });
    assert.doesNotThrow(() => validateMigrationAuthorization({ purpose: "RECOVERY_R1_BASELINE", capability, target: recoveryTarget, rows }));
    assert.throws(() => validateMigrationAuthorization({ purpose: "A1_UPGRADE", authorized: true, target: recoveryTarget, rows }), /A1 execution cannot target/);
    assert.throws(() => createRecoveryBaselineCapability({ argv: ["node", "recovery", "--execute-recovery", "--authorize-recovery-r1"], env: { ...process.env, PHASE3A_EXECUTION_APPROVED: "true" }, target: recoveryTarget, rows }), /invalid or ambiguous/);
    assert.throws(() => validateMigrationAuthorization({ purpose: "RECOVERY_R1_BASELINE", capability: { purpose: "RECOVERY_R1_BASELINE", targetId: recoveryTarget.targetId, runner: "phase3a-recovery-execution", scopeHash: capability.scopeHash }, target: recoveryTarget, rows }), /invalid/);
    assert.throws(() => createRecoveryBaselineCapability({ argv: ["node", "recovery", "--execute-recovery", "--authorize-recovery-r1"], env: process.env, target: recoveryTarget, rows: rows.slice(0, 25) }), /001-025/);
  } finally { if (old.target === undefined) delete process.env.PHASE3A_TARGET_ID; else process.env.PHASE3A_TARGET_ID = old.target; if (old.recovery === undefined) delete process.env.PHASE3A_RECOVERY_EXECUTION_APPROVED; else process.env.PHASE3A_RECOVERY_EXECUTION_APPROVED = old.recovery; if (old.a1 === undefined) delete process.env.PHASE3A_EXECUTION_APPROVED; else process.env.PHASE3A_EXECUTION_APPROVED = old.a1; }
});
