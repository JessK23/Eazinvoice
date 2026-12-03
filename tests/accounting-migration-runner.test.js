import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promises as fsp } from "node:fs";
import test from "node:test";
import { buildAccountingMigrationPlan, claimApprovalFile, claimApprovalOnce, compareRegistryVersions, createTestOnlyTransactionalApprovalStore, createTrustedVerificationBoundary, executeAccountingMigrationPlan, runAccountingMigrationPlan, validateDisposableTarget, validateTrustedKeyRegistry, verifySignedMigrationApproval, verifySignedRegistry } from "../scripts/accounting-migration-runner.mjs";

const root = path.resolve(process.cwd());

test("accounting plan preserves manifest order and both 006 migrations", () => {
  const plan = buildAccountingMigrationPlan({ root });
  const names = plan.baseline.map((entry) => entry.name);
  assert.equal(names.indexOf("006_business_audit_events.sql") < names.indexOf("006_compliance_engine_foundation.sql"), true);
  assert.equal(plan.baseline.length, 46);
  assert.equal(names.at(-1), "053_startup_read_role.sql");
  assert.equal(plan.candidates.length, 0);
  assert.equal(plan.databaseAccessed, false);
  assert.equal(plan.sqlExecuted, false);
});

test("approved manifest requires migration 053 and keeps candidates excluded", () => {
  const plan = buildAccountingMigrationPlan({ root });
  assert.equal(plan.baseline.some((entry) => entry.name === "053_startup_read_role.sql"), true);
  assert.equal(plan.baseline.some((entry) => entry.name.startsWith("046_")), false);
  assert.throws(() => buildAccountingMigrationPlan({ root, manifestPath: path.join(root, "missing-manifest.json") }), /ENOENT/);
});

test("candidates are omitted by default and selected only in canonical order", () => {
  const selected = [
    "049_accounting_period_update_candidate.sql",
    "046_versioned_operation_capabilities_candidate.sql",
  ];
  const plan = buildAccountingMigrationPlan({ root, candidates: selected });
  assert.deepEqual(plan.candidates.map((entry) => entry.name), selected);
  assert.equal(plan.migration045, false);
});

test("candidate, duplicate and missing manifest entries fail closed", () => {
  assert.throws(() => buildAccountingMigrationPlan({ root, candidates: ["045_missing.sql"] }), /Unknown candidate/);
  assert.throws(() => buildAccountingMigrationPlan({ root, candidates: ["046_versioned_operation_capabilities_candidate.sql", "046_versioned_operation_capabilities_candidate.sql"] }), /Duplicate candidate/);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "eazinvoice-runner-"));
  try {
    const manifest = path.join(temp, "manifest.json");
    fs.writeFileSync(manifest, JSON.stringify({ migrations: ["001_postgres_foundation.sql", "001_postgres_foundation.sql"] }), "utf8");
    assert.throws(() => buildAccountingMigrationPlan({ root, manifestPath: manifest }), /Duplicate manifest/);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});

test("plan validates missing files and hashes without directory scanning", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "eazinvoice-runner-"));
  try {
    fs.mkdirSync(path.join(temp, "database", "migrations"), { recursive: true });
    fs.writeFileSync(path.join(temp, "database", "migration-manifest-026-034.json"), JSON.stringify({ migrations: ["001_missing.sql"] }), "utf8");
    assert.throws(() => buildAccountingMigrationPlan({ root: temp }), /missing/);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
  const plan = buildAccountingMigrationPlan({ root });
  assert.match(plan.baseline[0].sha256, /^[A-F0-9]{64}$/);
});

test("approved manifest and migration fingerprints are enforced", () => {
  const plan = buildAccountingMigrationPlan({ root });
  assert.throws(() => buildAccountingMigrationPlan({ root, expectedManifestSha256: "0".repeat(64) }), /Manifest SHA-256/);
  assert.throws(() => buildAccountingMigrationPlan({ root, expectedMigrationSha256: { [plan.baseline[0].name]: "0".repeat(64) } }), /Migration SHA-256/);
  const verified = buildAccountingMigrationPlan({ root, expectedManifestSha256: plan.manifestSha256, expectedMigrationSha256: { [plan.baseline[0].name]: plan.baseline[0].sha256 } });
  assert.equal(verified.baseline[0].sha256, plan.baseline[0].sha256);
});

test("disposable target validation rejects unsafe targets and accepts explicit localhost identity", () => {
  assert.deepEqual(validateDisposableTarget("postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", { expectedDatabase: "eaz_1ba_acceptance", expectedPort: 55439 }).database, "eaz_1ba_acceptance");
  assert.throws(() => validateDisposableTarget("postgres://setup:secret@remote.example/eaz_1ba_acceptance", { expectedDatabase: "eaz_1ba_acceptance", expectedPort: 55439 }), /localhost/);
  assert.throws(() => validateDisposableTarget("postgres://setup:secret@127.0.0.1:55439/eazinvoice", { expectedDatabase: "eazinvoice", expectedPort: 55439 }), /Protected/);
  assert.throws(() => validateDisposableTarget("postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", { expectedDatabase: "other", expectedPort: 55439 }), /approved disposable identity/);
});

test("execution remains unavailable in the plan-only foundation", () => {
  assert.throws(() => executeAccountingMigrationPlan(), /not implemented|not authorized/i);
});

function canonical(value) { if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`; if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`; return JSON.stringify(value); }

test("Ed25519 approval is independently verified and binds the fresh baseline", () => {
  const plan = buildAccountingMigrationPlan({ root }); const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const target = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const payload = { schemaVersion: 1, approvalId: "approval-1", runId: "run-1", issuedAt: "2098-01-01T00:00:00.000Z", notBefore: "2098-01-01T00:00:00.000Z", expiresAt: "2099-01-01T00:00:00.000Z", operation: "accounting-migration-acceptance", target, manifestSha256: plan.manifestSha256, baselineOrder: plan.baseline.map((entry) => entry.name), migrationSha256: Object.fromEntries(plan.baseline.map((entry) => [entry.name, entry.sha256])), candidates: [], runnerSha256: "runner-fingerprint", adapterSha256: "adapter-fingerprint", keyId: "test-key" };
  const signature = crypto.sign(null, Buffer.from(canonical(payload)), privateKey).toString("base64");
  const verified = verifySignedMigrationApproval({ artifact: { algorithm: "Ed25519", signature, payload }, trustedKeys: { "test-key": publicKey }, planRoot: root, runnerSha256: "runner-fingerprint", now: new Date("2098-06-01T00:00:00.000Z") });
  assert.equal(verified.runId, "run-1");
  const tampered = { ...payload, runId: "run-2" };
  assert.throws(() => verifySignedMigrationApproval({ artifact: { algorithm: "Ed25519", signature, payload: tampered }, trustedKeys: { "test-key": publicKey }, planRoot: root, runnerSha256: "runner-fingerprint", now: new Date("2098-06-01T00:00:00.000Z") }), /invalid/i);
  assert.throws(() => verifySignedMigrationApproval({ artifact: { algorithm: "Ed25519", signature, payload }, trustedKeys: { "other-key": publicKey }, planRoot: root, runnerSha256: "runner-fingerprint", now: new Date("2098-06-01T00:00:00.000Z") }), /untrusted/i);
});

test("trusted registry enforces status, operation and validity", () => {
  const { publicKey } = crypto.generateKeyPairSync("ed25519");
  const registry = { schemaVersion: 1, registryVersion: "r1", keys: [{ keyId: "test-key", algorithm: "Ed25519", publicKey, operation: "accounting-migration-acceptance", notBefore: "2098-01-01T00:00:00.000Z", expiresAt: "2099-01-01T00:00:00.000Z", status: "active" }] };
  const valid = validateTrustedKeyRegistry(registry, { now: new Date("2098-06-01T00:00:00.000Z") });
  assert.equal(valid.keys["test-key"].valid, true);
  const revoked = validateTrustedKeyRegistry({ ...registry, keys: [{ ...registry.keys[0], status: "revoked" }] }, { now: new Date("2098-06-01T00:00:00.000Z") });
  assert.equal(revoked.keys["test-key"].valid, false);
  assert.throws(() => validateTrustedKeyRegistry({ ...registry, keys: [{ ...registry.keys[0], algorithm: "RSA" }] }), /Invalid/);
});

test("approval consumption requires a durable claim interface", async () => {
  const claimed = await claimApprovalOnce({ approvalId: "a1", runId: "r1", consumer: { async claim() { return { claimed: true }; } } });
  assert.equal(claimed.claimed, true);
  await assert.rejects(() => claimApprovalOnce({ approvalId: "a1", runId: "r1", consumer: { async claim() { return { claimed: false }; } } }), /already consumed|claimed/);
  await assert.rejects(() => claimApprovalOnce({ approvalId: "a1", runId: "r1" }), /Durable/);
});

test("signed registry requires an independent root and rejects rollback or tampering", () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const registry = { schemaVersion: 1, registryVersion: "2", keys: [] };
  const payload = { schemaVersion: 1, registryVersion: "2", rootKeyId: "root-test", registry };
  const signature = crypto.sign(null, Buffer.from(canonical(payload)), privateKey).toString("base64");
  assert.deepEqual(verifySignedRegistry({ artifact: { algorithm: "Ed25519", payload, signature }, rootKeys: { "root-test": publicKey }, minimumRegistryVersion: "1" }).keys, {});
  assert.throws(() => verifySignedRegistry({ artifact: { algorithm: "Ed25519", payload: { ...payload, registryVersion: "1" }, signature }, rootKeys: { "root-test": publicKey }, minimumRegistryVersion: "2" }), /rollback|invalid/i);
  assert.throws(() => verifySignedRegistry({ artifact: { algorithm: "Ed25519", payload, signature }, rootKeys: { other: publicKey } }), /untrusted/i);
});

test("canonical registry versions use strict exact decimal ordering", () => {
  for (const value of ["", " ", " 1", "1 ", "+1", "-1", "01", "1.0", "1e2", "0x10", "١", "1_0", null, undefined, true, [], {}]) assert.throws(() => compareRegistryVersions(value, "1"), /Invalid registry version/);
  assert.equal(compareRegistryVersions("0", "0"), 0); assert.equal(compareRegistryVersions("9", "10"), -1); assert.equal(compareRegistryVersions("10", "9"), 1); assert.equal(compareRegistryVersions("99", "100"), -1);
  const large = "900719925474099312345678901234567890"; assert.equal(compareRegistryVersions(`${large}9`, large), 1); assert.equal(compareRegistryVersions(large, large), 0);
});

test("signed registry rollback floor uses canonical numeric comparison", () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const make = (version) => { const payload = { schemaVersion: 1, registryVersion: version, rootKeyId: "root", registry: { schemaVersion: 1, registryVersion: version, keys: [] } }; return { algorithm: "Ed25519", payload, signature: crypto.sign(null, Buffer.from(canonical(payload)), privateKey).toString("base64") }; };
  assert.doesNotThrow(() => verifySignedRegistry({ artifact: make("10"), rootKeys: { root: publicKey }, minimumRegistryVersion: "9" }));
  assert.throws(() => verifySignedRegistry({ artifact: make("9"), rootKeys: { root: publicKey }, minimumRegistryVersion: "10" }), /rollback/);
  assert.throws(() => verifySignedRegistry({ artifact: make("01"), rootKeys: { root: publicKey }, minimumRegistryVersion: "1" }), /Invalid registry version/);
});

test("filesystem claim is atomic, bound and non-reusable", async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "eazinvoice-claims-"));
  const target = { database: "eaz_acceptance", ownershipLabel: "run-1", container: "c1", volume: "v1", network: "n1" };
  const results = await Promise.allSettled([1, 2].map(() => claimApprovalFile({ storeDir: dir, approvalId: "approval-1", runId: "run-1", target })));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.filter((r) => r.status === "rejected").length, 1);
  await assert.rejects(() => claimApprovalFile({ storeDir: dir, approvalId: "../escape", runId: "run-1", target }), /Malformed/);
  await assert.rejects(() => claimApprovalFile({ storeDir: dir, approvalId: "approval-1", runId: "run-2", target }), /consumed|conflicting/);
  await fsp.rm(dir, { recursive: true, force: true });
});

test("trusted verification boundary does not accept operational caller roots", () => {
  assert.throws(() => createTrustedVerificationBoundary({ rootKeys: {}, rollbackFloor: "1" }), /root|provisioned/i);
  const boundary = createTrustedVerificationBoundary({ rootKeys: { test: "test-key" }, rollbackFloor: "2", testOnly: true });
  assert.equal(typeof boundary.verifyRegistry, "function");
});

test("claim store rejects corrupted existing claim records and symlinked stores", async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "eazinvoice-claims-"));
  await fsp.writeFile(path.join(dir, "bad.claim"), "not-json", "utf8");
  await assert.rejects(() => claimApprovalFile({ storeDir: dir, approvalId: "bad", runId: "run-1", target: { database: "eaz_acceptance", ownershipLabel: "run-1" } }), /corrupted|Unexpected|JSON/i);
  const link = `${dir}-link`;
  try { await fsp.symlink(dir, link, "junction"); await assert.rejects(() => claimApprovalFile({ storeDir: link, approvalId: "x", runId: "run-1", target: { database: "eaz_acceptance", ownershipLabel: "run-1" } }), /real directory|claim store/i); } catch (error) { if (error?.code !== "EPERM") throw error; } finally { await fsp.rm(link, { recursive: true, force: true }).catch(() => {}); await fsp.rm(dir, { recursive: true, force: true }); }
});

test("filesystem claim acknowledgement does not overstate durability and detects modification", async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "eazinvoice-claims-integrity-"));
  const target = { database: "eaz_acceptance", ownershipLabel: "run-1", container: "c1", volume: "v1", network: "n1" };
  try {
    const result = await claimApprovalFile({ storeDir: dir, approvalId: "integrity-1", runId: "run-1", target });
    assert.equal(result.durable, false);
    assert.equal(result.persistence, "file-synced-unverified");
    assert.equal(result.integrity, "unkeyed-digest");
    const file = path.join(dir, "integrity-1.claim");
    const record = JSON.parse(await fsp.readFile(file, "utf8"));
    record.target.database = "other";
    await fsp.writeFile(file, JSON.stringify(record), "utf8");
    await assert.rejects(() => claimApprovalFile({ storeDir: dir, approvalId: "integrity-1", runId: "run-1", target }), /modified|corrupted|conflicting/i);
  } finally { await fsp.rm(dir, { recursive: true, force: true }); }
});

function authorized(plan, target, runnerSha256 = "runner-fingerprint") {
  return {
    runId: "run-1", expiresAt: "2099-01-01T00:00:00.000Z", target,
    manifestSha256: plan.manifestSha256, runnerSha256,
    baselineOrder: plan.baseline.map((entry) => entry.name), candidates: plan.candidates.map((entry) => entry.name),
    migrationSha256: Object.fromEntries([...plan.baseline, ...plan.candidates].map((entry) => [entry.name, entry.sha256])),
  };
}
function approvalStore(plan, target, runnerSha256 = "runner-fingerprint") { return createTestOnlyTransactionalApprovalStore([{ approvalId: "approval-1", runId: "run-1", target, manifestSha256: plan.manifestSha256, runnerSha256, expiresAt: "2099-01-01T00:00:00.000Z" }]); }
function evidenceAck(payload) { return { durable: true, runId: payload.runId, approvalId: payload.approvalId, evidenceRecordId: payload.evidenceRecordId }; }

test("injected execution validates authorization, target, empty history and order", async () => {
  const plan = buildAccountingMigrationPlan({ root, candidates: ["046_versioned_operation_capabilities_candidate.sql"] });
  const targetConfig = { connectionString: "postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", database: "eaz_1ba_acceptance", port: 55439 };
  const events = []; const executed = [];
  const approvedTarget = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const executor = { async verifyTarget() { return { ...approvedTarget, runId: "run-1", owned: true }; }, async readHistory() { return { status: "verified-empty", entries: [] }; }, async executeMigration(entry) { executed.push(entry.name); }, async verifyCompletion() {}, async recordEvidence(event) { events.push(event); return evidenceAck(event); } };
  const result = await runAccountingMigrationPlan({ plan, authorization: { ...authorized(plan, approvedTarget), approvalId: "approval-1" }, trustedApprovalVerifier: async ({ authorization }) => authorization, approvalStore: approvalStore(plan, approvedTarget), targetConfig, runnerSha256: "runner-fingerprint", executor });
  assert.equal(result.completed.length, 47);
  assert.equal(executed.at(-1), "046_versioned_operation_capabilities_candidate.sql");
  assert.equal(events.length, 47);
});

test("injected execution rejects expired or mismatched authorization before executor use", async () => {
  const plan = buildAccountingMigrationPlan({ root });
  const targetConfig = { connectionString: "postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", database: "eaz_1ba_acceptance", port: 55439 };
  let calls = 0; const executor = { async verifyTarget() { calls += 1; }, async readHistory() { calls += 1; return { status: "verified-empty", entries: [] }; }, async executeMigration() { calls += 1; }, async verifyCompletion() {}, async recordEvidence(event) { return evidenceAck(event); } };
  const expired = authorized(plan, { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance" }); expired.expiresAt = "2020-01-01T00:00:00.000Z";
  await assert.rejects(() => runAccountingMigrationPlan({ plan, authorization: expired, trustedApprovalVerifier: async ({ authorization }) => authorization, approvalStore: approvalStore(plan, expired.target), targetConfig, runnerSha256: "runner-fingerprint", executor }), /expired/);
  assert.equal(calls, 0);
  const wrong = authorized(plan, { host: "127.0.0.1", port: "55439", database: "other" });
  await assert.rejects(() => runAccountingMigrationPlan({ plan, authorization: wrong, trustedApprovalVerifier: async ({ authorization }) => authorization, approvalStore: approvalStore(plan, wrong.target), targetConfig, runnerSha256: "runner-fingerprint", executor }), /does not match the target/);
  assert.equal(calls, 0);
});

test("unverified or forged claim durability cannot reach the migration executor", async () => {
  const plan = buildAccountingMigrationPlan({ root });
  const targetConfig = { connectionString: "postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", database: "eaz_1ba_acceptance", port: 55439 };
  const approvedTarget = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  let executorCalls = 0;
  const executor = { async verifyTarget() { executorCalls += 1; }, async readHistory() { executorCalls += 1; return { status: "verified-empty", entries: [] }; }, async executeMigration() { executorCalls += 1; }, async verifyCompletion() {}, async recordEvidence(event) { return evidenceAck(event); } };
  const unverified = { async claim({ approvalId, runId }) { return { claimed: true, approvalId, runId, claimStoreIdentity: "test-store", claimTimestamp: "2098-01-01T00:00:00.000Z", durable: false, persistence: "file-synced-unverified" }; } };
  await assert.rejects(() => runAccountingMigrationPlan({ plan, authorization: { ...authorized(plan, approvedTarget), approvalId: "approval-1" }, trustedApprovalVerifier: async ({ authorization }) => authorization, approvalStore: unverified, targetConfig, runnerSha256: "runner-fingerprint", executor }), /trusted transactional approval store/);
  assert.equal(executorCalls, 0);
  const forged = { async claim({ approvalId, runId }) { return { claimed: true, approvalId, runId, claimStoreIdentity: "test-store", claimTimestamp: "2098-01-01T00:00:00.000Z", durable: true, persistence: "file-synced-unverified" }; } };
  await assert.rejects(() => runAccountingMigrationPlan({ plan, authorization: { ...authorized(plan, approvedTarget), approvalId: "approval-1" }, trustedApprovalVerifier: async ({ authorization }) => authorization, approvalStore: forged, targetConfig, runnerSha256: "runner-fingerprint", executor }), /trusted transactional approval store/);
  assert.equal(executorCalls, 0);
});

test("transactional simulator permits exactly one concurrent consumer", async () => {
  const plan = buildAccountingMigrationPlan({ root });
  const target = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const store = approvalStore(plan, target);
  const request = { approvalId: "approval-1", runId: "run-1", target, manifestSha256: plan.manifestSha256, runnerSha256: "runner-fingerprint" };
  const results = await Promise.allSettled([store.consume(request), store.consume(request)]);
  assert.equal(results.filter((item) => item.status === "fulfilled").length, 1);
  assert.equal(results.filter((item) => item.status === "rejected").length, 1);
  assert.equal(store.snapshot().consumed, 1);
});

test("transactional simulator distinguishes pre-commit failure from lost post-commit acknowledgement", async () => {
  const plan = buildAccountingMigrationPlan({ root });
  const target = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const request = { approvalId: "approval-1", runId: "run-1", target, manifestSha256: plan.manifestSha256, runnerSha256: "runner-fingerprint" };
  const before = approvalStore(plan, target); before.configure({ failCommit: true });
  await assert.rejects(() => before.consume(request), /commit failed/); assert.equal(before.snapshot().consumed, 0);
  const after = approvalStore(plan, target); after.configure({ interruptAfterCommit: true });
  await assert.rejects(() => after.consume(request), /lost after commit/); assert.equal(after.snapshot().consumed, 1);
  await assert.rejects(() => after.consume(request), /already consumed/);
});

test("transactional simulator rejects malformed, revoked, expired and conflicting requests", async () => {
  const plan = buildAccountingMigrationPlan({ root });
  const target = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const request = { approvalId: "approval-1", runId: "run-1", target, manifestSha256: plan.manifestSha256, runnerSha256: "runner-fingerprint" };
  await assert.rejects(() => approvalStore(plan, target).consume({}), /Malformed/);
  await assert.rejects(() => approvalStore(plan, target).consume({ ...request, target: { ...target, database: "other" } }), /conflict/);
  await assert.rejects(() => createTestOnlyTransactionalApprovalStore([{ ...request, status: "revoked" }]).consume(request), /revoked/);
  await assert.rejects(() => createTestOnlyTransactionalApprovalStore([{ ...request, expiresAt: "2000-01-01T00:00:00.000Z" }]).consume(request), /expired/);
});

test("runner classifies evidence acknowledgement failures and stops later migrations", async () => {
  const plan = buildAccountingMigrationPlan({ root, candidates: ["046_versioned_operation_capabilities_candidate.sql"] });
  const targetConfig = { connectionString: "postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", database: "eaz_1ba_acceptance", port: 55439 };
  const approvedTarget = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const executed = [];
  const executor = { async verifyTarget() { return { ...approvedTarget, runId: "run-1", owned: true }; }, async readHistory() { return { status: "verified-empty", entries: [] }; }, async executeMigration(entry) { executed.push(entry.name); }, async verifyCompletion() {}, async recordEvidence() { return null; } };
  await assert.rejects(() => runAccountingMigrationPlan({ plan, authorization: { ...authorized(plan, approvedTarget), approvalId: "approval-1" }, trustedApprovalVerifier: async ({ authorization }) => authorization, approvalStore: approvalStore(plan, approvedTarget), targetConfig, runnerSha256: "runner-fingerprint", executor }), /EVIDENCE_INCOMPLETE/);
  assert.equal(executed.length, 1);
});

test("runner preserves consumed approval when consumption acknowledgement is lost", async () => {
  const plan = buildAccountingMigrationPlan({ root });
  const targetConfig = { connectionString: "postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", database: "eaz_1ba_acceptance", port: 55439 };
  const approvedTarget = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const store = approvalStore(plan, approvedTarget); store.configure({ interruptAfterCommit: true });
  let executorCalls = 0;
  const executor = { async verifyTarget() { executorCalls += 1; }, async readHistory() { executorCalls += 1; return { status: "verified-empty", entries: [] }; }, async executeMigration() { executorCalls += 1; }, async verifyCompletion() {}, async recordEvidence(event) { return evidenceAck(event); } };
  await assert.rejects(() => runAccountingMigrationPlan({ plan, authorization: { ...authorized(plan, approvedTarget), approvalId: "approval-1" }, trustedApprovalVerifier: async ({ authorization }) => authorization, approvalStore: store, targetConfig, runnerSha256: "runner-fingerprint", executor }), /lost after commit/);
  assert.equal(executorCalls, 0);
  assert.equal(store.snapshot().consumed, 1);
  await assert.rejects(() => store.consume({ approvalId: "approval-1", runId: "run-1", target: approvedTarget, manifestSha256: plan.manifestSha256, runnerSha256: "runner-fingerprint" }), /already consumed/);
});

test("transactional consumption rejects conflicting run binding", async () => {
  const plan = buildAccountingMigrationPlan({ root });
  const target = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const store = approvalStore(plan, target);
  await assert.rejects(() => store.consume({ approvalId: "approval-1", runId: "other-run", target, manifestSha256: plan.manifestSha256, runnerSha256: "runner-fingerprint" }), /conflict/);
  assert.equal(store.snapshot().consumed, 0);
});

test("transactional consumption rejects conflicting manifest fingerprint", async () => {
  const plan = buildAccountingMigrationPlan({ root });
  const target = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const store = approvalStore(plan, target);
  await assert.rejects(() => store.consume({ approvalId: "approval-1", runId: "run-1", target, manifestSha256: "0".repeat(64), runnerSha256: "runner-fingerprint" }), /conflict/);
  assert.equal(store.snapshot().consumed, 0);
});

test("transactional consumption rejects conflicting runner fingerprint", async () => {
  const plan = buildAccountingMigrationPlan({ root });
  const target = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const store = approvalStore(plan, target);
  await assert.rejects(() => store.consume({ approvalId: "approval-1", runId: "run-1", target, manifestSha256: plan.manifestSha256, runnerSha256: "other-runner" }), /conflict/);
  assert.equal(store.snapshot().consumed, 0);
});

test("runner refuses execution without a trusted transactional approval store", async () => {
  const plan = buildAccountingMigrationPlan({ root }); let executorCalls = 0;
  const executor = { async verifyTarget() { executorCalls += 1; }, async readHistory() { executorCalls += 1; return { status: "verified-empty", entries: [] }; }, async executeMigration() { executorCalls += 1; }, async verifyCompletion() {}, async recordEvidence(event) { return evidenceAck(event); } };
  await assert.rejects(() => runAccountingMigrationPlan({ plan, authorization: {}, trustedApprovalVerifier: async () => ({}), targetConfig: { connectionString: "postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", database: "eaz_1ba_acceptance", port: 55439 }, runnerSha256: "runner-fingerprint", executor }), /trusted transactional approval store/);
  assert.equal(executorCalls, 0);
});

test("filesystem approval claim cannot authorize migration execution", async () => {
  const plan = buildAccountingMigrationPlan({ root }); let executorCalls = 0;
  const executor = { async verifyTarget() { executorCalls += 1; }, async readHistory() { executorCalls += 1; return { status: "verified-empty", entries: [] }; }, async executeMigration() { executorCalls += 1; }, async verifyCompletion() {}, async recordEvidence(event) { return evidenceAck(event); } };
  const filesystemClaim = { async claim() { return { claimed: true, durable: true, durabilityProof: "independently-anchored" }; } };
  await assert.rejects(() => runAccountingMigrationPlan({ plan, authorization: {}, trustedApprovalVerifier: async () => ({}), claimStore: filesystemClaim, targetConfig: { connectionString: "postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", database: "eaz_1ba_acceptance", port: 55439 }, runnerSha256: "runner-fingerprint", executor }), /trusted transactional approval store/);
  assert.equal(executorCalls, 0);
});

test("injected execution stops on first migration failure without retry or later execution", async () => {
  const plan = buildAccountingMigrationPlan({ root }); const targetConfig = { connectionString: "postgres://setup:secret@127.0.0.1:55439/eaz_1ba_acceptance", database: "eaz_1ba_acceptance", port: 55439 }; const executed = []; const evidence = [];
  const approvedTarget = { host: "127.0.0.1", port: "55439", database: "eaz_1ba_acceptance", container: "c1", volume: "v1", network: "n1", ownershipLabel: "run-1", postgresMajor: 17 };
  const executor = { async verifyTarget() { return { ...approvedTarget, runId: "run-1", owned: true }; }, async readHistory() { return { status: "verified-empty", entries: [] }; }, async executeMigration(entry) { executed.push(entry.name); if (executed.length === 2) throw new Error("synthetic failure"); }, async verifyCompletion() {}, async recordEvidence(event) { evidence.push(event); return evidenceAck(event); } };
  await assert.rejects(() => runAccountingMigrationPlan({ plan, authorization: { ...authorized(plan, approvedTarget), approvalId: "approval-1" }, trustedApprovalVerifier: async ({ authorization }) => authorization, approvalStore: approvalStore(plan, approvedTarget), targetConfig, runnerSha256: "runner-fingerprint", executor }), /stopped at/);
  assert.equal(executed.length, 2); assert.equal(evidence.at(-1).status, "failed");
});
