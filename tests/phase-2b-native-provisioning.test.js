import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildInvocation, createProvenance, dispatchCli, lifecycleTransition, parseCliArgs, readProvenanceKeyWithHandle, requireAuthorization, requireOperationAuthorization, runAuthorizedInit, runBoundedProcess, validateAndReadProvenanceKey, validateCleanupPreflight, validateManifest, validateNativeConfig, validatePortState, validateServerIdentity, verifyProvenance } from "../scripts/phase-2b-native-provisioning.mjs";

function config(dataDir) { return validateNativeConfig({ clusterId: "run-20261122", dataDir, port: 55441, host: "127.0.0.1" }); }

test("native config rejects existing, unsafe, remote and invalid targets", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gate02-"));
  try {
    assert.throws(() => config(root), /already exists/);
    assert.throws(() => validateNativeConfig({ clusterId: "postgresql", dataDir: path.join(root, "new"), port: 55441, host: "127.0.0.1" }), /Invalid|reserved/);
    assert.throws(() => validateNativeConfig({ clusterId: "run-20261122", dataDir: path.join(root, "new"), port: 55441, host: "0.0.0.0" }), /127/);
    assert.throws(() => validateNativeConfig({ clusterId: "run-20261122", dataDir: path.join(root, "new"), port: 1, host: "127.0.0.1" }, { fsImpl: { ...fs, existsSync: () => false, lstatSync: fs.lstatSync } }), /invalid/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("mutating commands require cluster-bound confirmation", () => {
  const c = { clusterId: "run-20261122" };
  assert.equal(requireAuthorization(c, "inspect"), true);
  assert.throws(() => requireAuthorization(c, "init", "wrong"), /authorization/);
  assert.equal(requireAuthorization(c, "init", "GATE02:run-20261122"), true);
});

test("manifest rejects wrong fingerprint and preserves approved scope", () => {
  assert.throws(() => validateManifest({ manifestPath: "database/migration-manifest-026-034.json", expectedSha256: "0".repeat(64) }), /fingerprint/);
  const m = validateManifest({ manifestPath: "database/migration-manifest-026-034.json" });
  assert.equal(m.migrations.length, 46);
  assert.equal(m.migrations.at(-1), "053_startup_read_role.sql");
});

test("invocations use absolute explicit executables and loopback", () => {
  const c = validateNativeConfig({ clusterId: "run-20261122", dataDir: path.join(os.tmpdir(), "new-gate02"), port: 55441, host: "127.0.0.1" }, { fsImpl: { existsSync: () => false, lstatSync: fs.lstatSync } });
  const invocation = buildInvocation(c, "start");
  assert.equal(invocation.executable.toLowerCase().endsWith("pg_ctl.exe"), true);
  assert.match(invocation.args.join(" "), /127\.0\.0\.1/);
});

test("provenance is cluster-bound and tamper-evident", () => {
  const c = { clusterId: "run-20261122", dataDir: "C:\\Temp\\gate02\\data", port: 55441, host: "127.0.0.1", database: "eazinvoice_gate02_run-20261122" };
  const p = createProvenance({ config: c, instanceId: "instance-1", key: "synthetic-authority" });
  assert.equal(verifyProvenance({ config: c, provenance: p, instanceId: "instance-1", key: "synthetic-authority" }), true);
  assert.throws(() => verifyProvenance({ config: { ...c, port: 55442 }, provenance: p, instanceId: "instance-1", key: "synthetic-authority" }), /provenance mismatch/);
});

test("CLI and lifecycle controls reject ambiguous transitions and authorization reuse", () => {
  assert.equal(parseCliArgs([]).operation, "inspect");
  assert.throws(() => parseCliArgs(["--operation", "init", "--operation", "start"]), /Duplicate/);
  assert.equal(lifecycleTransition("uninitialized", "init"), "initialized");
  assert.throws(() => lifecycleTransition("uninitialized", "start"), /Invalid lifecycle/);
  const c = { clusterId: "run-20261122" };
  assert.throws(() => requireOperationAuthorization(c, "init", "GATE02:run-20261122:start"), /Operation-specific/);
});

test("bounded process supervision rejects timeout, cancellation and nonzero exit", async () => {
  const child = { stderr: { on() {} }, on(event, handler) { if (event === "close") this.close = handler; }, kill() { this.killed = true; } };
  await assert.rejects(() => runBoundedProcess({ executable: "pg_ctl.exe", args: [] }, { timeoutMs: 5, spawnImpl: () => child }), /timed out/);
  assert.equal(child.killed, true);
  const failed = { stderr: { on(_, handler) { handler("secret"); } }, on(event, handler) { if (event === "close") queueMicrotask(() => handler(1)); } };
  await assert.rejects(() => runBoundedProcess({ executable: "psql.exe", args: [] }, { spawnImpl: () => failed }), /exit code 1.*\[REDACTED\]/);
});

test("port, server identity and cleanup preflights fail closed", () => {
  assert.throws(() => validatePortState({ port: 55441, occupied: true, owner: "other" }), /occupied/);
  const c = { clusterId: "run-20261122", dataDir: "C:\\Temp\\gate02\\data", port: 55441, host: "127.0.0.1", database: "eazinvoice_gate02_run-20261122" };
  const p = createProvenance({ config: c, instanceId: "instance-1", lifecycle: "stopped", key: "synthetic-authority" });
  assert.throws(() => validateServerIdentity({ observed: { database: "wrong", port: 55441, host: "127.0.0.1", instance_id: "instance-1" }, config: c, provenance: p, instanceId: "instance-1", key: "synthetic-authority" }), /identity mismatch/);
  assert.throws(() => validateCleanupPreflight({ config: c, provenance: p, key: "synthetic-authority", instanceId: "instance-1", serverRunning: true, confirmation: "GATE02:run-20261122:cleanup", fsImpl: { existsSync: () => true, lstatSync: () => ({ isDirectory: () => true, isSymbolicLink: () => false }) } }), /running/);
});

test("restricted init entrypoint binds identity, authorization and target", async () => {
  const dataDir = path.join(os.tmpdir(), "gate02-init-entry");
  const config = { clusterId: "run-20261122", dataDir, port: 55441, host: "127.0.0.1", executables: { initdb: "C:\\Program Files\\PostgreSQL\\17\\bin\\initdb.exe" } };
  const calls = [];
  const files = new Set();
  const fsImpl = { existsSync: (file) => files.has(file), lstatSync: () => ({ isSymbolicLink: () => false, mode: 0 }) };
  const result = await runAuthorizedInit({ config, confirmation: "GATE02:run-20261122:init", instanceId: "instance-1", provenanceKey: "synthetic-key", executionIdentity: { verified: true, elevated: false }, expectedInitdb: config.executables.initdb, fsImpl, runProcessImpl: async (invocation) => { calls.push(invocation); files.add(path.join(dataDir, "PG_VERSION")); files.add(path.join(dataDir, "postgresql.conf")); }, writeProvenance: () => {} });
  assert.equal(result.lifecycle, "initialized");
  assert.equal(calls.length, 1);
  assert.match(calls[0].executable, /initdb\.exe$/i);
});

test("restricted init rejects unsafe authorization and execution contexts", async () => {
  const base = { clusterId: "run-20261122", dataDir: path.join(os.tmpdir(), "gate02-init-entry-2"), port: 55441, host: "127.0.0.1", executables: { initdb: "C:\\Program Files\\PostgreSQL\\17\\bin\\initdb.exe" } };
  const fsImpl = { existsSync: () => false, lstatSync: () => ({ isSymbolicLink: () => false, mode: 0 }) };
  const common = { config: base, instanceId: "instance-1", provenanceKey: "synthetic-key", executionIdentity: { verified: true, elevated: false }, expectedInitdb: base.executables.initdb, fsImpl, runProcessImpl: async () => {} };
  await assert.rejects(() => runAuthorizedInit({ ...common, confirmation: "GATE02:run-20261122:start" }), /Operation-specific/);
  await assert.rejects(() => runAuthorizedInit({ ...common, confirmation: "GATE02:run-20261122:init", executionIdentity: { verified: true, elevated: true } }), /non-elevated/);
  await assert.rejects(() => runAuthorizedInit({ ...common, confirmation: "GATE02:run-20261122:init", expectedInitdb: "C:\\other\\initdb.exe" }), /approved PostgreSQL/);
});

test("init failure is preserved for manual review and never advances lifecycle", async () => {
  const dataDir = path.join(os.tmpdir(), "gate02-init-entry-3");
  const config = { clusterId: "run-20261122", dataDir, port: 55441, host: "127.0.0.1", executables: { initdb: "C:\\Program Files\\PostgreSQL\\17\\bin\\initdb.exe" } };
  const fsImpl = { existsSync: () => false, lstatSync: () => ({ isSymbolicLink: () => false, mode: 0 }) };
  await assert.rejects(() => runAuthorizedInit({ config, confirmation: "GATE02:run-20261122:init", instanceId: "instance-1", provenanceKey: "synthetic-key", executionIdentity: { verified: true, elevated: false }, expectedInitdb: config.executables.initdb, fsImpl, runProcessImpl: async () => { throw new Error("exit code 1"); } }), /manual review/);
});

test("actual CLI dispatch reaches only authorized init", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gate02-cli-"));
  try {
    const dataDir = path.join(root, "data");
    const keyFile = path.join(root, "key.txt");
    fs.writeFileSync(keyFile, "synthetic-key", { flag: "wx" });
    const initdb = "C:\\Program Files\\PostgreSQL\\17\\bin\\initdb.exe";
    const seen = [];
    const result = await dispatchCli(["--operation", "init", "--cluster-id", "run-20261122", "--port", "55441", "--host", "127.0.0.1", "--data-dir", dataDir, "--initdb-path", initdb, "--confirm", "GATE02:run-20261122:init", "--instance-id", "instance-1", "--provenance-key-file", keyFile], { executeInit: async (options) => { seen.push(options); return { lifecycle: "initialized" }; }, readKey: () => "a".repeat(64) });
    assert.equal(result.lifecycle, "initialized");
    assert.equal(seen.length, 1);
    await assert.rejects(() => dispatchCli(["--operation", "start", "--cluster-id", "run-20261122", "--port", "55441", "--host", "127.0.0.1", "--data-dir", dataDir, "--confirm", "GATE02:run-20261122:start"]), /Only the explicitly authorized init/);
    assert.equal(parseCliArgs([]).operation, "inspect");
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("provenance key validation requires explicit owner, ACL and handle evidence", () => {
  const base = { keyFilePath: "C:\\Users\\Jess\\AppData\\Local\\EazInvoice\\gate02\\keys\\key", repositoryRoot: "C:\\Users\\Jess\\Documents\\eazinvoice", ownerSid: "S-1-5-21-owner", systemSid: "S-1-5-18", fileSecurity: { ownerSid: "S-1-5-21-owner", entries: [{ principalSid: "S-1-5-21-owner", accessType: "allow", rights: "read", inherited: false }] }, parentSecurity: { ownerSid: "S-1-5-21-owner", entries: [{ principalSid: "S-1-5-21-owner", accessType: "allow", rights: "read", inherited: false }] }, readThroughHandle: () => "a".repeat(64) };
  assert.equal(validateAndReadProvenanceKey(base), "a".repeat(64));
  assert.throws(() => validateAndReadProvenanceKey({ ...base, fileSecurity: { ...base.fileSecurity, reparsePoint: true } }), /unsafe/);
  assert.throws(() => validateAndReadProvenanceKey({ ...base, fileSecurity: { ...base.fileSecurity, entries: [{ principalSid: "S-1-1-0", accessType: "allow", rights: "read", inherited: false }] } }), /unauthorized/);
  assert.throws(() => validateAndReadProvenanceKey({ ...base, parentSecurity: { ...base.parentSecurity, entries: [{ principalSid: base.ownerSid, accessType: "allow", rights: "write", inherited: false }] } }), /unauthorized/);
  assert.throws(() => validateAndReadProvenanceKey({ ...base, readThroughHandle: () => "secret" }), /format/);
  assert.throws(() => validateAndReadProvenanceKey({ ...base, fileSecurity: { ...base.fileSecurity, entries: [{ ...base.fileSecurity.entries[0], inherited: true }] } }), /inherited/);
});

test("handle-bound key access verifies and reads the same object", () => {
  let closed = false;
  const adapter = { openVerifiedKey: () => ({ securityVerified: true, reparsePoint: false, replaced: false, readUtf8: (limit) => { assert.equal(limit, 128); return "b".repeat(64); }, close: () => { closed = true; } }) };
  assert.equal(readProvenanceKeyWithHandle({ keyFilePath: "C:\\safe\\key", ownerSid: "owner", systemSid: "system", securityAdapter: adapter }), "b".repeat(64));
  assert.equal(closed, true);
  assert.throws(() => readProvenanceKeyWithHandle({ keyFilePath: "C:\\safe\\key", securityAdapter: { openVerifiedKey: () => { throw new Error("security unavailable"); } } }), /security unavailable/);
  assert.throws(() => readProvenanceKeyWithHandle({ keyFilePath: "C:\\safe\\key", securityAdapter: { openVerifiedKey: () => ({ securityVerified: false, readUtf8: () => "b".repeat(64), close: () => {} }) } }), /unsafe/);
  assert.throws(() => readProvenanceKeyWithHandle({ keyFilePath: "C:\\safe\\key", securityAdapter: { openVerifiedKey: () => ({ securityVerified: true, readUtf8: () => "short", close: () => {} }) } }), /format/);
});
