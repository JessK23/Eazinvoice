import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";

const script = path.resolve("scripts/phase-3a-preflight.ps1");
const valid = JSON.stringify({ status: "CLI_PROBE", migrationCount: 45, execution: "NOT_RUN", target: { targetId: "phase3a-upgrade-rehearsal-1" } });
const target = "postgresql://user:secret@127.0.0.1:55492/eazinvoice_phase3a_upgrade_rehearsal";

function run({ stdout = valid, stderr = "", exit = 0, connection = target } = {}) {
  return spawnSync("powershell", ["-NoProfile", "-File", script, "-ProbeStdout", stdout, "-ProbeStderr", stderr, "-ProbeExitCode", String(exit), "-ConnectionString", connection, "-SecretFile", ".env.phase3a-a1"], { encoding: "utf8" });
}
function parsed(result) { return JSON.parse(result.stdout.trim()); }

test("valid multiline probe and trailing newline pass", () => { const r = run({ stdout: `\n${valid}\n`, stderr: "warning" }); assert.equal(r.status, 0); assert.equal(parsed(r).status, "PASS"); });
test("nonzero probe exit fails even when text looks valid", () => { const r = run({ exit: 1 }); assert.notEqual(r.status, 0); assert.equal(parsed(r).status, "BLOCKED"); });
test("invalid JSON fails", () => { const r = run({ stdout: "CLI_PROBE" }); assert.notEqual(r.status, 0); });
test("missing status, count, execution or target fails", () => {
  for (const value of [{ migrationCount: 45, execution: "NOT_RUN", target: { targetId: "phase3a-upgrade-rehearsal-1" } }, { status: "CLI_PROBE", migrationCount: 44, execution: "NOT_RUN", target: { targetId: "phase3a-upgrade-rehearsal-1" } }, { status: "CLI_PROBE", migrationCount: 45, execution: "RUN", target: { targetId: "phase3a-upgrade-rehearsal-1" } }, { status: "CLI_PROBE", migrationCount: 45, execution: "NOT_RUN", target: { targetId: "wrong" } }]) { const r = run({ stdout: JSON.stringify(value) }); assert.notEqual(r.status, 0); }
});
test("database target is exact and credentials are not required for validation output", () => { const r = run({ connection: "postgresql://user:secret@127.0.0.1:55492/phase3a_upgrade_rehearsal" }); assert.notEqual(r.status, 0); assert.match(r.stdout, /target mismatch/); assert.doesNotMatch(r.stdout, /secret/); });
test("correct database name passes", () => { const r = run(); assert.equal(r.status, 0); assert.match(r.stdout, /eazinvoice_phase3a_upgrade_rehearsal/); });
test("Target 2 preflight rejects Target 1 credential path", () => { const result = spawnSync("powershell", ["-NoProfile", "-File", script, "-TargetId", "phase3a-upgrade-rehearsal-2", "-ProbeStdout", valid.replace("phase3a-upgrade-rehearsal-1", "phase3a-upgrade-rehearsal-2"), "-ProbeExitCode", "0", "-SecretFile", ".env.phase3a-a1", "-ConnectionString", "postgresql://user:secret@127.0.0.1:55493/eazinvoice_phase3a_upgrade_rehearsal_2"], { encoding: "utf8" }); assert.notEqual(result.status, 0); assert.match(result.stdout, /belongs to another target/); });
test("Target 3 preflight validates its exact profile", () => { const probe = valid.replace("phase3a-upgrade-rehearsal-1", "phase3a-upgrade-rehearsal-3"); const result = spawnSync("powershell", ["-NoProfile", "-File", script, "-TargetId", "phase3a-upgrade-rehearsal-3", "-ProbeStdout", probe, "-ProbeExitCode", "0", "-SecretFile", ".env.phase3a-a1-3", "-ConnectionString", "postgresql://user:secret@127.0.0.1:55494/eazinvoice_phase3a_upgrade_rehearsal_3"], { encoding: "utf8" }); assert.equal(result.status, 0); assert.match(result.stdout, /55494\/eazinvoice_phase3a_upgrade_rehearsal_3/); });
