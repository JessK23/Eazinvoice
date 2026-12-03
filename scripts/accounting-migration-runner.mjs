import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promises as fsp } from "node:fs";

const ROOT = path.resolve(process.cwd());
const MANIFEST_PATH = path.join(ROOT, "database", "migration-manifest-026-034.json");
const MIGRATIONS_DIR = path.join(ROOT, "database", "migrations");
const CANDIDATES = Object.freeze([
  "046_versioned_operation_capabilities_candidate.sql",
  "047_versioned_capability_accounting_period_rls_candidate.sql",
  "048_restricted_accounting_period_writes_candidate.sql",
  "049_accounting_period_update_candidate.sql",
]);
const TEST_APPROVAL_STORE_BRAND = Symbol("test-only-transactional-approval-store");

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").toUpperCase();
}

function canonicalize(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

const APPROVAL_FIELDS = new Set(["schemaVersion", "approvalId", "runId", "issuedAt", "notBefore", "expiresAt", "operation", "target", "manifestSha256", "baselineOrder", "migrationSha256", "candidates", "runnerSha256", "adapterSha256", "keyId"]);

export function validateTrustedKeyRegistry(registry, { expectedFingerprint, now = new Date() } = {}) {
  if (!registry || registry.schemaVersion !== 1 || !registry.registryVersion || !Array.isArray(registry.keys)) throw new Error("Malformed trusted key registry.");
  if (expectedFingerprint && sha256Canonical(registryWithoutFingerprint(registry)) !== String(expectedFingerprint).toUpperCase()) throw new Error("Trusted key registry fingerprint mismatch.");
  const seen = new Set(); const result = {};
  for (const key of registry.keys) {
    if (!key?.keyId || seen.has(key.keyId) || key.algorithm !== "Ed25519" || !key.publicKey || !key.operation || !key.notBefore || !key.expiresAt) throw new Error("Invalid trusted key registry entry.");
    seen.add(key.keyId);
    const valid = key.status === "active" && now >= new Date(key.notBefore) && now < new Date(key.expiresAt);
    result[key.keyId] = { ...key, valid };
  }
  return Object.freeze({ schemaVersion: 1, registryVersion: registry.registryVersion, keys: Object.freeze(result) });
}

export function verifySignedRegistry({ artifact, rootKeys, minimumRegistryVersion = "", now = new Date() } = {}) {
  if (!artifact?.payload || artifact.algorithm !== "Ed25519" || typeof artifact.signature !== "string") throw new Error("Malformed signed registry artifact.");
  const { payload } = artifact;
  if (payload.schemaVersion !== 1 || !payload.registryVersion || !payload.rootKeyId || !rootKeys?.[payload.rootKeyId]) throw new Error("Untrusted registry artifact.");
  if (minimumRegistryVersion && compareRegistryVersions(payload.registryVersion, minimumRegistryVersion) < 0) throw new Error("Registry rollback rejected.");
  if (!crypto.verify(null, Buffer.from(canonicalize(payload)), rootKeys[payload.rootKeyId], Buffer.from(artifact.signature, "base64"))) throw new Error("Registry signature is invalid.");
  return validateTrustedKeyRegistry(payload.registry, { now });
}

export function createTrustedVerificationBoundary({ rootKeys, rollbackFloor, testOnly = false } = {}) {
  if (!testOnly) throw new Error("Operational trust source is not provisioned.");
  if (!rootKeys || !rollbackFloor) throw new Error("Trusted root and rollback floor are required.");
  const frozenKeys = Object.freeze({ ...rootKeys }); const floor = String(rollbackFloor);
  return Object.freeze({ verifyRegistry: (artifact, options = {}) => verifySignedRegistry({ artifact, rootKeys: frozenKeys, minimumRegistryVersion: floor, now: options.now }) });
}

function registryWithoutFingerprint(registry) { const { fingerprint, ...body } = registry; return body; }
function sha256Canonical(value) { return crypto.createHash("sha256").update(canonicalize(value)).digest("hex").toUpperCase(); }

export function compareRegistryVersions(left, right) {
  const parse = (value) => { const text = String(value ?? ""); if (!/^(0|[1-9]\d*)$/.test(text)) throw new Error("Invalid registry version."); return BigInt(text); };
  const a = parse(left); const b = parse(right); return a < b ? -1 : a > b ? 1 : 0;
}

export function verifySignedMigrationApproval({ artifact, trustedKeys, trustedRegistry, planRoot = ROOT, runnerSha256, now = new Date() } = {}) {
  if (!artifact || typeof artifact !== "object" || !artifact.payload || artifact.algorithm !== "Ed25519" || typeof artifact.signature !== "string") throw new Error("Malformed signed approval artifact.");
  const payload = artifact.payload;
  if (Object.keys(payload).some((key) => !APPROVAL_FIELDS.has(key))) throw new Error("Signed approval contains unsupported fields.");
  const registry = trustedRegistry ? validateTrustedKeyRegistry(trustedRegistry, { now }) : null;
  const keyEntry = registry?.keys?.[payload.keyId];
  const publicKey = keyEntry?.publicKey || trustedKeys?.[payload.keyId];
  if (payload.schemaVersion !== 1 || payload.operation !== "accounting-migration-acceptance" || !payload.keyId || !publicKey || (keyEntry && !keyEntry.valid) || (keyEntry && keyEntry.operation !== payload.operation)) throw new Error("Unsupported or untrusted approval.");
  for (const field of ["approvalId", "runId", "issuedAt", "notBefore", "expiresAt", "manifestSha256", "runnerSha256", "keyId"]) if (typeof payload[field] !== "string" || !payload[field]) throw new Error(`Approval field is missing: ${field}`);
  if (!payload.target || !Array.isArray(payload.baselineOrder) || !Array.isArray(payload.candidates) || !payload.migrationSha256) throw new Error("Approval baseline or target is incomplete.");
  const nowMs = now.getTime(); const before = new Date(payload.notBefore).getTime(); const expires = new Date(payload.expiresAt).getTime();
  if (!Number.isFinite(before) || !Number.isFinite(expires) || nowMs < before || nowMs >= expires) throw new Error("Approval is outside its validity window.");
  const signature = Buffer.from(artifact.signature, "base64");
  if (!signature.length || !crypto.verify(null, Buffer.from(canonicalize(payload)), publicKey, signature)) throw new Error("Approval signature is invalid.");
  const plan = buildAccountingMigrationPlan({ root: planRoot, candidates: payload.candidates, expectedManifestSha256: payload.manifestSha256, expectedMigrationSha256: payload.migrationSha256 });
  if (String(payload.runnerSha256).toUpperCase() !== String(runnerSha256).toUpperCase()) throw new Error("Approval runner fingerprint does not match.");
  if (JSON.stringify(payload.baselineOrder) !== JSON.stringify(plan.baseline.map((entry) => entry.name))) throw new Error("Approval baseline order does not match.");
  return Object.freeze({ ...payload, target: Object.freeze({ ...payload.target }), baselineOrder: [...payload.baselineOrder], candidates: [...payload.candidates], migrationSha256: { ...payload.migrationSha256 } });
}

function readManifest(manifestPath = MANIFEST_PATH) {
  const raw = fs.readFileSync(manifestPath, "utf8");
  const manifest = JSON.parse(raw);
  if (!Array.isArray(manifest.migrations) || manifest.migrations.length === 0) throw new Error("Migration manifest must contain migrations.");
  const seen = new Set();
  for (const name of manifest.migrations) {
    if (typeof name !== "string" || path.basename(name) !== name || !name.endsWith(".sql")) throw new Error(`Invalid manifest migration: ${name}`);
    if (seen.has(name)) throw new Error(`Duplicate manifest migration: ${name}`);
    if (CANDIDATES.includes(name)) throw new Error(`Candidate migration is not allowed in the authoritative manifest: ${name}`);
    seen.add(name);
  }
  return { manifest, manifestHash: sha256(manifestPath) };
}

function resolveMigration(name) {
  const file = path.resolve(MIGRATIONS_DIR, name);
  const root = `${path.resolve(MIGRATIONS_DIR)}${path.sep}`;
  if (!file.startsWith(root)) throw new Error(`Migration escapes migration directory: ${name}`);
  if (!fs.existsSync(file)) throw new Error(`Manifest migration is missing: ${name}`);
  return { name, path: file, sha256: sha256(file) };
}

function resolveCandidates(selected = []) {
  const names = Array.isArray(selected) ? selected : [];
  const seen = new Set();
  for (const name of names) {
    if (!CANDIDATES.includes(name)) throw new Error(`Unknown candidate migration: ${name}`);
    if (seen.has(name)) throw new Error(`Duplicate candidate migration: ${name}`);
    seen.add(name);
  }
  return names.map(resolveMigration);
}

export function buildAccountingMigrationPlan({ root = ROOT, manifestPath = path.join(root, "database/migration-manifest-026-034.json"), candidates = [], expectedManifestSha256, expectedMigrationSha256 = {} } = {}) {
  const previousRoot = process.cwd();
  try {
    process.chdir(root);
    const { manifest, manifestHash } = readManifest(manifestPath);
    if (expectedManifestSha256 && manifestHash !== String(expectedManifestSha256).toUpperCase()) throw new Error("Manifest SHA-256 does not match the approved fingerprint.");
    const baseline = manifest.migrations.map(resolveMigration);
    const selectedCandidates = resolveCandidates(candidates);
    const allEntries = [...baseline, ...selectedCandidates];
    for (const entry of allEntries) {
      const expected = expectedMigrationSha256[entry.name];
      if (expected && entry.sha256 !== String(expected).toUpperCase()) throw new Error(`Migration SHA-256 does not match the approved fingerprint: ${entry.name}`);
    }
    return Object.freeze({
      mode: "plan-only",
      root: path.resolve(root),
      manifestPath: path.resolve(manifestPath),
      manifestSha256: manifestHash,
      baseline,
      candidates: selectedCandidates,
      migration045: false,
      databaseAccessed: false,
      sqlExecuted: false,
    });
  } finally {
    process.chdir(previousRoot);
  }
}

export function validateDisposableTarget(connectionString, { expectedDatabase, expectedPort } = {}) {
  if (!connectionString) throw new Error("Explicit disposable target is required.");
  const url = new URL(connectionString);
  if (!(url.protocol === "postgres:" || url.protocol === "postgresql:")) throw new Error("Target must be PostgreSQL.");
  if (!["127.0.0.1", "localhost", "::1"].includes(url.hostname)) throw new Error("Target must be localhost-only.");
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!expectedDatabase || database !== expectedDatabase) throw new Error("Target database does not match the approved disposable identity.");
  if (expectedPort !== undefined && String(url.port) !== String(expectedPort)) throw new Error("Target port does not match the approved disposable port.");
  if (/production|render|eazinvoice$/i.test(database)) throw new Error("Protected or production-like database target rejected.");
  if (!url.username || !url.password) throw new Error("Disposable credentials must be explicit.");
  return Object.freeze({ host: url.hostname, port: url.port, database, user: decodeURIComponent(url.username) });
}

export function executeAccountingMigrationPlan() {
  throw new Error("Accounting migration execution is not implemented in this plan-only increment.");
}

export async function claimApprovalOnce({ approvalId, runId, consumer } = {}) {
  if (!approvalId || !runId || typeof consumer?.claim !== "function") throw new Error("Durable approval-consumption interface is required.");
  const result = await consumer.claim({ approvalId, runId });
  if (!result || result.claimed !== true) throw new Error("Approval is already consumed or could not be claimed.");
  return Object.freeze({ approvalId, runId, claimed: true });
}

function safeClaimId(value) {
  const id = String(value || "");
  if (!/^[A-Za-z0-9._-]{1,160}$/.test(id) || id === "." || id === "..") throw new Error("Malformed approval identity.");
  return id;
}

export async function claimApprovalFile({ storeDir, approvalId, runId, target } = {}) {
  if (!storeDir) throw new Error("Approval claim store is required.");
  const id = safeClaimId(approvalId); const run = safeClaimId(runId);
  if (!target || typeof target !== "object" || !target.database || !target.ownershipLabel) throw new Error("Approval target binding is required.");
  await fsp.mkdir(storeDir, { recursive: true });
  const storeStat = await fsp.lstat(storeDir);
  if (!storeStat.isDirectory() || storeStat.isSymbolicLink()) throw new Error("Approval claim store must be a real directory.");
  const root = await fsp.realpath(storeDir); const file = path.resolve(root, `${id}.claim`);
  if (!file.startsWith(`${root}${path.sep}`)) throw new Error("Approval claim path escapes store.");
  const body = { schemaVersion: 1, approvalId: id, runId: run, target: { database: target.database, ownershipLabel: target.ownershipLabel, container: target.container || null, volume: target.volume || null, network: target.network || null }, claimedAt: new Date().toISOString() };
  const record = JSON.stringify({ ...body, recordSha256: crypto.createHash("sha256").update(canonicalize(body)).digest("hex").toUpperCase() });
  let handle;
  try { handle = await fsp.open(file, "wx", 0o600); await handle.writeFile(record, "utf8"); await handle.sync(); await handle.close(); return Object.freeze({ claimed: true, approvalId: id, runId: run, claimStoreIdentity: root, claimTimestamp: body.claimedAt, durable: false, persistence: "file-synced-unverified", integrity: "unkeyed-digest" }); }
  catch (error) { try { await handle?.close(); } catch {} if (error?.code === "EEXIST") { try { const stat = await fsp.lstat(file); if (stat.isSymbolicLink() || !stat.isFile()) throw new Error("Claim file has an unexpected type."); const existing = JSON.parse(await fsp.readFile(file, "utf8")); const { recordSha256, ...existingBody } = existing; const expectedDigest = crypto.createHash("sha256").update(canonicalize(existingBody)).digest("hex").toUpperCase(); if (existing.schemaVersion !== 1 || existing.approvalId !== id || existing.runId !== run || recordSha256 !== expectedDigest) throw new Error("Claim record is corrupted, modified or conflicting."); } catch (inspectionError) { throw new Error(`Approval claim rejected: ${inspectionError.message}`); } throw new Error("Approval is already consumed or conflicting."); } throw new Error("Approval claim store failure."); }
}

export function createTestOnlyTransactionalApprovalStore(records = []) {
  const approvals = new Map(records.map((record) => [record.approvalId, { ...record }]));
  const consumed = new Map();
  let commitFailure = false;
  let interruptBeforeCommit = false;
  let interruptAfterCommit = false;
  const store = {
    [TEST_APPROVAL_STORE_BRAND]: true,
    testOnly: true,
    configure({ failCommit = false, interruptBeforeCommit: interrupt = false, interruptAfterCommit: after = false } = {}) { commitFailure = failCommit; interruptBeforeCommit = interrupt; interruptAfterCommit = after; },
    async consume(request = {}) {
      if (!request.approvalId || !request.runId || !request.target || !request.manifestSha256 || !request.runnerSha256) throw new Error("Malformed approval-consumption request.");
      const approval = approvals.get(request.approvalId);
      if (!approval || approval.status === "revoked" || approval.expiresAt && new Date(approval.expiresAt).getTime() <= Date.now()) throw new Error("Approval is unknown, revoked or expired.");
      if (approval.runId !== request.runId || approval.manifestSha256 !== request.manifestSha256 || approval.runnerSha256 !== request.runnerSha256 || JSON.stringify(approval.target) !== JSON.stringify(request.target)) throw new Error("Approval binding conflict.");
      if (consumed.has(request.approvalId)) throw new Error("Approval is already consumed or conflicting.");
      if (interruptBeforeCommit) throw new Error("Approval consumption interrupted before commit.");
      if (commitFailure) throw new Error("Approval consumption commit failed.");
      const record = Object.freeze({ consumptionRecordId: `${request.approvalId}:${request.runId}`, approvalId: request.approvalId, runId: request.runId, target: { ...request.target }, manifestSha256: request.manifestSha256, runnerSha256: request.runnerSha256, consumedAt: new Date().toISOString(), state: "CONSUMED" });
      consumed.set(request.approvalId, record);
      if (interruptAfterCommit) throw new Error("Approval consumption acknowledgement lost after commit.");
      return Object.freeze({ committed: true, consumptionRecordId: record.consumptionRecordId, approvalId: record.approvalId, runId: record.runId, store: "test-only-transactional-simulator" });
    },
    snapshot() { return Object.freeze({ approvals: approvals.size, consumed: consumed.size }); },
  };
  return Object.freeze(store);
}

function requireAuthorization(authorization, plan, target, runnerSha256, now = new Date()) {
  if (!authorization || typeof authorization !== "object") throw new Error("Trusted execution authorization is required.");
  if (!authorization.runId || !authorization.expiresAt || new Date(authorization.expiresAt).getTime() <= now.getTime()) throw new Error("Execution authorization is missing or expired.");
  if (authorization.target?.host !== target.host || String(authorization.target?.port) !== String(target.port) || authorization.target?.database !== target.database) throw new Error("Execution authorization does not match the target.");
  if (String(authorization.manifestSha256).toUpperCase() !== plan.manifestSha256) throw new Error("Execution authorization does not match the manifest fingerprint.");
  if (String(authorization.runnerSha256).toUpperCase() !== String(runnerSha256).toUpperCase()) throw new Error("Execution authorization does not match the runner fingerprint.");
  if (JSON.stringify(authorization.baselineOrder) !== JSON.stringify(plan.baseline.map((entry) => entry.name))) throw new Error("Execution authorization does not match migration order.");
  const authorizedCandidates = Array.isArray(authorization.candidates) ? authorization.candidates : [];
  if (JSON.stringify(authorizedCandidates) !== JSON.stringify(plan.candidates.map((entry) => entry.name))) throw new Error("Execution authorization does not match candidate selection.");
  for (const entry of [...plan.baseline, ...plan.candidates]) {
    if (String(authorization.migrationSha256?.[entry.name] || "").toUpperCase() !== entry.sha256) throw new Error(`Execution authorization does not match migration fingerprint: ${entry.name}`);
  }
}

export async function runAccountingMigrationPlan({ plan, authorization, trustedApprovalVerifier, approvalStore, claimStore, targetConfig, runnerSha256, executor, now = new Date() } = {}) {
  if (!plan || plan.mode !== "plan-only") throw new Error("A validated accounting migration plan is required.");
  if (typeof trustedApprovalVerifier !== "function") throw new Error("An independent trusted approval verifier is required.");
  if (!approvalStore || approvalStore[TEST_APPROVAL_STORE_BRAND] !== true || approvalStore.testOnly !== true || typeof approvalStore.consume !== "function") throw new Error("A trusted transactional approval store is required; filesystem claims are not operationally sufficient.");
  if (!executor || typeof executor.verifyTarget !== "function" || typeof executor.readHistory !== "function" || typeof executor.executeMigration !== "function" || typeof executor.verifyCompletion !== "function" || typeof executor.recordEvidence !== "function") throw new Error("A complete injected execution interface is required.");
  const target = validateDisposableTarget(targetConfig?.connectionString, { expectedDatabase: targetConfig?.database, expectedPort: targetConfig?.port });
  const approved = await trustedApprovalVerifier({ authorization, plan, target, runnerSha256, now });
  const freshPlan = buildAccountingMigrationPlan({ root: plan.root, candidates: approved.candidates, expectedManifestSha256: approved.manifestSha256, expectedMigrationSha256: approved.migrationSha256 });
  requireAuthorization(approved, freshPlan, target, runnerSha256, now);
  const claim = await approvalStore.consume({ approvalId: approved.approvalId, runId: approved.runId, target: { ...approved.target, host: target.host, port: target.port, database: target.database }, manifestSha256: approved.manifestSha256, candidates: approved.candidates, runnerSha256 });
  if (!claim || claim.committed !== true || claim.approvalId !== approved.approvalId || claim.runId !== approved.runId || !claim.consumptionRecordId || claim.store !== "test-only-transactional-simulator") throw new Error("Approval consumption acknowledgement is missing or mismatched.");
  const events = [];
  const record = async (event) => {
    const safe = { runId: approved.runId, migration: event.migration || null, operation: event.operation, status: event.status, error: event.error ? String(event.error).replace(/(postgres(?:ql)?:\/\/[^\s]+|password|secret|token|key)[^\s]*/gi, "[REDACTED]") : undefined };
    events.push(safe);
    let acknowledgement;
    try { acknowledgement = await executor.recordEvidence({ ...safe, approvalId: approved.approvalId, migrationFingerprint: event.fingerprint || null, timestamp: new Date().toISOString(), evidenceRecordId: `${approved.runId}:${event.migration || event.operation}` }); }
    catch (error) { const incomplete = new Error(`EVIDENCE_INCOMPLETE: ${error.message}`); incomplete.code = "EVIDENCE_INCOMPLETE"; throw incomplete; }
    if (!acknowledgement || acknowledgement.durable !== true || acknowledgement.runId !== approved.runId || acknowledgement.approvalId !== approved.approvalId || acknowledgement.evidenceRecordId !== `${approved.runId}:${event.migration || event.operation}`) { const incomplete = new Error("EVIDENCE_INCOMPLETE: evidence acknowledgement is missing or mismatched."); incomplete.code = "EVIDENCE_INCOMPLETE"; throw incomplete; }
  };
  const attestation = await executor.verifyTarget(target);
  const expected = approved.target;
  if (!attestation || attestation.database !== expected.database || attestation.host !== expected.host || String(attestation.port) !== String(expected.port) || attestation.runId !== approved.runId || attestation.container !== expected.container || attestation.volume !== expected.volume || attestation.network !== expected.network || attestation.ownershipLabel !== expected.ownershipLabel || attestation.postgresMajor !== expected.postgresMajor || attestation.owned !== true) throw new Error("Executor target attestation is missing or mismatched.");
  const history = await executor.readHistory(target);
  if (!history || history.status !== "verified-empty" || !Array.isArray(history.entries) || history.entries.length !== 0) throw new Error("Disposable migration history is missing, malformed or non-empty.");
  const entries = [...freshPlan.baseline, ...freshPlan.candidates];
  for (const entry of entries) {
    try {
      await executor.executeMigration(entry, target);
      await executor.verifyCompletion(entry, target);
      await record({ operation: "migration", migration: entry.name, status: "completed" });
    } catch (error) {
      if (error?.code === "EVIDENCE_INCOMPLETE") throw error;
      try { await record({ operation: "migration", migration: entry.name, status: "failed", error: error.message }); } catch { /* incomplete evidence remains a failure */ }
      throw new Error(`Migration failed and execution stopped at ${entry.name}: ${error.message}`);
    }
  }
  return Object.freeze({ runId: authorization.runId, target: { host: target.host, port: target.port, database: target.database }, completed: entries.map((entry) => entry.name), events });
}

function parseCandidates(value) {
  if (!value) return [];
  return value.split(",").map((name) => name.trim()).filter(Boolean);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  if (process.argv.includes("--execute")) throw new Error("Execution is not authorized or implemented; use plan-only mode.");
  const unknown = process.argv.slice(2).filter((arg) => !arg.startsWith("--candidates="));
  if (unknown.length) throw new Error(`Unknown argument: ${unknown[0]}`);
  const plan = buildAccountingMigrationPlan({ candidates: parseCandidates(process.argv.find((arg) => arg.startsWith("--candidates="))?.slice("--candidates=".length)) });
  process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
}
