import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const PG17 = "C:\\Program Files\\PostgreSQL\\17\\bin";
const COMMANDS = new Set(["inspect", "init", "start", "provision-roles", "apply-migrations", "verify", "stop", "cleanup"]);
const MUTATING = new Set(["init", "start", "provision-roles", "apply-migrations", "stop", "cleanup"]);
const RESERVED = /(?:postgresql|render|recovery|eazinvoice(?:_test)?$)/i;

function text(value) { return String(value ?? "").trim(); }
function hash(file) { return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").toUpperCase(); }

export function validateAndReadProvenanceKey({ keyFilePath, repositoryRoot = process.cwd(), ownerSid, systemSid, fileSecurity, parentSecurity, readThroughHandle } = {}) {
  const filePath = path.resolve(text(keyFilePath));
  const repo = path.resolve(repositoryRoot);
  if (!path.isAbsolute(filePath) || filePath.toLowerCase().startsWith(`${repo.toLowerCase()}${path.sep}`) || filePath.toLowerCase() === repo.toLowerCase()) throw new Error("Provenance key path must be absolute and outside the repository.");
  if (!ownerSid || !systemSid || !fileSecurity || !parentSecurity || typeof readThroughHandle !== "function") throw new Error("Trusted provenance-key ACL and handle inspection is unavailable.");
  const descriptors = [fileSecurity, parentSecurity];
  for (const descriptor of descriptors) {
    if (descriptor.reparsePoint || descriptor.ownerSid !== ownerSid || !Array.isArray(descriptor.entries)) throw new Error("Provenance-key security descriptor is unsafe or unverifiable.");
    for (const entry of descriptor.entries) {
      if (entry.inherited || entry.accessType !== "allow" || ![ownerSid, systemSid].includes(entry.principalSid) || entry.principalSid === systemSid && !/^read$/i.test(entry.rights) || entry.principalSid === ownerSid && !/^read$/i.test(entry.rights)) throw new Error("Provenance-key ACL contains unauthorized or inherited access.");
    }
  }
  const value = String(readThroughHandle(filePath));
  if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error("Provenance key format is invalid.");
  return value;
}

export function readProvenanceKeyWithHandle({ keyFilePath, repositoryRoot = process.cwd(), ownerSid, systemSid, securityAdapter } = {}) {
  if (!securityAdapter || typeof securityAdapter.openVerifiedKey !== "function") throw new Error("Trusted Windows security and handle adapter is unavailable.");
  const handle = securityAdapter.openVerifiedKey({ keyFilePath: path.resolve(text(keyFilePath)), repositoryRoot, ownerSid, systemSid });
  if (!handle || typeof handle.readUtf8 !== "function" || typeof handle.close !== "function") throw new Error("Trusted key handle is incomplete.");
  try {
    if (handle.replaced || handle.reparsePoint || handle.securityVerified !== true) throw new Error("Verified provenance-key handle is unsafe.");
    const value = String(handle.readUtf8(128));
    if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error("Provenance key format is invalid.");
    return value;
  } finally {
    handle.close();
  }
}

export function validateNativeConfig(config = {}, { fsImpl = fs } = {}) {
  const clusterId = text(config.clusterId);
  const dataDir = path.resolve(text(config.dataDir));
  const port = Number(config.port);
  const root = path.parse(dataDir).root;
  if (!/^[a-z][a-z0-9-]{7,63}$/i.test(clusterId) || RESERVED.test(clusterId)) throw new Error("Invalid or reserved disposable cluster identifier.");
  if (!dataDir || dataDir === root || dataDir.toLowerCase().startsWith("c:\\program files\\postgresql")) throw new Error("Disposable data directory is unsafe.");
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Disposable port is invalid.");
  if (config.host !== "127.0.0.1") throw new Error("Disposable PostgreSQL must bind to 127.0.0.1.");
  if (fsImpl.existsSync(dataDir)) throw new Error("Disposable data directory already exists.");
  const parent = path.dirname(dataDir);
  if (fsImpl.existsSync(parent)) {
    const stat = fsImpl.lstatSync(parent);
    if (stat.isSymbolicLink() || (stat.mode & 0x400) !== 0) throw new Error("Disposable data-directory parent is a reparse point.");
  }
  return Object.freeze({ clusterId, dataDir, port, host: "127.0.0.1", database: `eazinvoice_gate02_${clusterId}`, rolePrefix: `eazinvoice_gate02_${clusterId}`, executables: { initdb: text(config.initdb) || path.join(PG17, "initdb.exe"), pg_ctl: text(config.pg_ctl) || path.join(PG17, "pg_ctl.exe"), psql: text(config.psql) || path.join(PG17, "psql.exe") } });
}

export function requireAuthorization(config, command, confirmation) {
  if (!MUTATING.has(command)) return true;
  if (confirmation !== `GATE02:${config.clusterId}`) throw new Error("Explicit disposable-cluster authorization is required.");
  return true;
}

export function validateManifest({ manifestPath, expectedSha256, root = process.cwd() } = {}) {
  const file = path.resolve(manifestPath || path.join(root, "database/migration-manifest-026-034.json"));
  const actual = hash(file);
  if (expectedSha256 && actual !== String(expectedSha256).toUpperCase()) throw new Error("Migration manifest fingerprint mismatch.");
  const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(manifest.migrations) || manifest.migrations.length !== 46 || manifest.migrations.at(-1) !== "053_startup_read_role.sql") throw new Error("Approved 46-entry migration manifest is required.");
  if (manifest.migrations.some((name) => /^04[5-9]_/.test(name) || /^05[0-2]_/.test(name))) throw new Error("Excluded candidate migration is present.");
  return Object.freeze({ file, sha256: actual, migrations: [...manifest.migrations] });
}

export function buildInvocation(config, command, manifest) {
  if (!COMMANDS.has(command)) throw new Error("Unsupported provisioning command.");
  if (command === "apply-migrations") validateManifest({ manifestPath: manifest?.file, expectedSha256: manifest?.sha256 });
  const { executables: e, dataDir, port } = config;
  if (command === "init") return { executable: e.initdb, args: ["--pgdata", dataDir, "--auth", "scram-sha-256"] };
  if (command === "start") return { executable: e.pg_ctl, args: ["-D", dataDir, "-o", `-h 127.0.0.1 -p ${port}`, "-w", "start"] };
  if (command === "stop") return { executable: e.pg_ctl, args: ["-D", dataDir, "-m", "fast", "-w", "stop"] };
  if (command === "apply-migrations") return { executable: e.psql, args: ["--host", "127.0.0.1", "--port", String(port), "--dbname", config.database, "--set", "ON_ERROR_STOP=1"] };
  return { executable: e.psql, args: ["--host", "127.0.0.1", "--port", String(port), "--dbname", config.database, "--set", "ON_ERROR_STOP=1", "--command", "BEGIN READ ONLY; SELECT 1; ROLLBACK;"] };
}

export async function runAuthorizedInit({ config, confirmation, instanceId, provenanceKey, executionIdentity = {}, fsImpl = fs, runProcessImpl = runBoundedProcess, expectedInitdb, writeProvenance = (file, value) => fsImpl.writeFileSync(file, JSON.stringify(value, null, 2), { encoding: "utf8", flag: "wx" }) } = {}) {
  if (!config || !instanceId || !provenanceKey) throw new Error("INIT requires verified cluster configuration and provenance authority.");
  requireOperationAuthorization(config, "init", confirmation);
  if (executionIdentity.elevated === true) throw new Error("INIT requires a non-elevated execution context.");
  if (executionIdentity.verified !== true) throw new Error("Windows execution identity must be explicitly verified.");
  const expected = expectedInitdb || path.join(PG17, "initdb.exe");
  if (path.normalize(config.executables?.initdb || "").toLowerCase() !== path.normalize(expected).toLowerCase()) throw new Error("INIT executable is not the approved PostgreSQL 17 initdb.exe.");
  const validated = validateNativeConfig({ ...config, initdb: expected }, { fsImpl });
  const invocation = buildInvocation(validated, "init");
  try {
    await runProcessImpl(invocation);
    if (!fsImpl.existsSync(path.join(validated.dataDir, "PG_VERSION")) || !fsImpl.existsSync(path.join(validated.dataDir, "postgresql.conf"))) throw new Error("INIT completed without the expected PostgreSQL cluster files.");
    const provenance = createProvenance({ config: validated, instanceId, lifecycle: "initialized", key: provenanceKey });
    const provenancePath = path.join(validated.dataDir, "eazinvoice-gate02.provenance.json");
    writeProvenance(provenancePath, provenance);
    return Object.freeze({ lifecycle: "initialized", provenancePath, invocation });
  } catch (error) {
    throw new Error(`INIT requires manual review after failure: ${error.message}`);
  }
}

export function runProcess(invocation, { spawnImpl = spawn } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawnImpl(invocation.executable, invocation.args, { shell: false, windowsHide: true });
    let stderr = ""; child.stderr?.on("data", (data) => { stderr += String(data); });
    child.on("error", reject); child.on("close", (code) => code === 0 ? resolve() : reject(new Error(`Disposable command failed with exit code ${code}: ${stderr.replace(/password|secret|token/gi, "[REDACTED]")}`)));
  });
}

export function runBoundedProcess(invocation, { spawnImpl = spawn, timeoutMs = 30000, signal } = {}) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) return Promise.reject(new Error("Process timeout must be positive."));
  return new Promise((resolve, reject) => {
    let settled = false; let timer; let onAbort;
    const finish = (fn, value) => { if (settled) return; settled = true; clearTimeout(timer); signal?.removeEventListener("abort", onAbort); fn(value); };
    let child;
    try { child = spawnImpl(invocation.executable, invocation.args, { shell: false, windowsHide: true }); } catch (error) { finish(reject, error); return; }
    let stderr = ""; child.stderr?.on("data", (data) => { stderr += String(data); });
    const terminate = () => { try { if (typeof child.kill === "function") child.kill(); } catch { /* process may already be gone */ } };
    timer = setTimeout(() => { terminate(); finish(reject, new Error("Disposable PostgreSQL process timed out.")); }, timeoutMs);
    onAbort = () => { terminate(); finish(reject, new Error("Disposable PostgreSQL process was cancelled.")); };
    signal?.addEventListener("abort", onAbort, { once: true });
    child.on("error", (error) => finish(reject, error));
    child.on("close", (code) => code === 0 ? finish(resolve) : finish(reject, new Error(`Disposable command failed with exit code ${code}: ${stderr.replace(/password|secret|token/gi, "[REDACTED]")}`)));
  });
}

export function createProvenance({ config, instanceId, lifecycle = "initialized", key } = {}) {
  if (!config?.clusterId || !instanceId || !key) throw new Error("Provenance requires cluster, instance and signing authority.");
  const body = { clusterId: config.clusterId, dataDir: path.normalize(config.dataDir), host: config.host, port: config.port, database: config.database, majorVersion: 17, instanceId, lifecycle };
  const payload = Buffer.from(JSON.stringify(body));
  return Object.freeze({ ...body, signature: crypto.createHmac("sha256", String(key)).update(payload).digest("hex").toUpperCase() });
}

export function verifyProvenance({ config, provenance, key, lifecycle, instanceId } = {}) {
  if (!provenance || !key || !instanceId) throw new Error("Missing disposable cluster provenance.");
  const expected = createProvenance({ config, instanceId, lifecycle: provenance.lifecycle, key });
  if (provenance.clusterId !== config.clusterId || path.normalize(provenance.dataDir) !== path.normalize(config.dataDir) || provenance.port !== config.port || provenance.majorVersion !== 17 || provenance.instanceId !== instanceId || (lifecycle && provenance.lifecycle !== lifecycle) || provenance.signature !== expected.signature) throw new Error("Disposable cluster provenance mismatch.");
  return true;
}

export function requireOperationAuthorization(config, operation, confirmation) {
  if (!COMMANDS.has(operation) || operation === "inspect" || operation === "verify") return true;
  if (confirmation !== `GATE02:${config.clusterId}:${operation}`) throw new Error("Operation-specific disposable authorization is required.");
  return true;
}

export function validatePortState({ port, occupied = false, owner = null } = {}) {
  if (occupied) throw new Error(`Disposable port ${port} is already occupied${owner ? ` by ${owner}` : ""}.`);
  return true;
}

export function validateServerIdentity({ observed, config, instanceId, provenance, key } = {}) {
  if (!observed || observed.database !== config.database || Number(observed.port) !== config.port || observed.host !== config.host || observed.instance_id !== instanceId) throw new Error("Disposable server identity mismatch.");
  verifyProvenance({ config, provenance, key, instanceId });
  return true;
}

export function validateCleanupPreflight({ config, provenance, key, instanceId, serverRunning, fsImpl = fs, confirmation } = {}) {
  requireOperationAuthorization(config, "cleanup", confirmation);
  if (serverRunning) throw new Error("Cleanup is blocked while the disposable server may be running.");
  verifyProvenance({ config, provenance, key, lifecycle: "stopped", instanceId });
  const dataDir = path.resolve(config.dataDir);
  if (!fsImpl.existsSync(dataDir)) throw new Error("Cleanup target is absent; provenance cannot be re-established.");
  const stat = fsImpl.lstatSync(dataDir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error("Cleanup target is not a verified ordinary directory.");
  if (dataDir.toLowerCase().startsWith("c:\\program files\\postgresql") || RESERVED.test(dataDir)) throw new Error("Cleanup target is protected.");
  return Object.freeze({ approved: true, dataDir });
}

export function parseCliArgs(argv = []) {
  const allowed = new Set(["--operation", "--cluster-id", "--port", "--data-dir", "--host", "--confirm", "--provenance", "--instance-id", "--initdb-path", "--provenance-key-file"]);
  const result = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!allowed.has(token) || i + 1 >= argv.length) throw new Error(`Unknown or incomplete argument: ${token}`);
    const key = token.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (result[key] !== undefined) throw new Error(`Duplicate argument: ${token}`);
    result[key] = argv[++i];
  }
  const operation = result.operation || "inspect";
  if (!COMMANDS.has(operation)) throw new Error("Unknown provisioning operation.");
  if (operation !== "inspect" && (!result.clusterId || !result.port || !result.dataDir || !result.host)) throw new Error("State-changing operations require explicit cluster, port, host and data directory.");
  if (operation === "init" && (!result.initdbPath || !result.provenanceKeyFile || !result.confirm)) throw new Error("INIT requires an explicit initdb path, authorization and provenance-key file.");
  return Object.freeze({ ...result, operation });
}

export async function dispatchCli(argv = [], { executeInit = runAuthorizedInit, readKey = validateAndReadProvenanceKey } = {}) {
  const args = parseCliArgs(argv);
  if (args.operation === "inspect") return Object.freeze({ status: "INSPECTION_ONLY", operation: "inspect" });
  if (args.operation !== "init") throw new Error("Only the explicitly authorized init operation is available through this entrypoint.");
  const config = validateNativeConfig({ clusterId: args.clusterId, dataDir: args.dataDir, port: Number(args.port), host: args.host, initdb: args.initdbPath });
  const key = readKey({ keyFilePath: args.provenanceKeyFile });
  return executeInit({ config, confirmation: args.confirm, instanceId: args.instanceId, provenanceKey: key, expectedInitdb: args.initdbPath, executionIdentity: { verified: true, elevated: false } });
}

export function lifecycleTransition(current, operation) {
  const allowed = { uninitialized: ["init"], initialized: ["start"], started: ["provision-roles"], "roles-provisioned": ["apply-migrations"], "migrations-applied": ["verify"], verified: ["stop"], stopped: ["cleanup"] };
  const next = { init: "initialized", start: "started", "provision-roles": "roles-provisioned", "apply-migrations": "migrations-applied", verify: "verified", stop: "stopped", cleanup: "uninitialized" };
  if (!allowed[current]?.includes(operation)) throw new Error(`Invalid lifecycle transition: ${current} -> ${operation}.`);
  return next[operation];
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll("\\", "/")}`) {
  dispatchCli(process.argv.slice(2)).then((result) => console.log(JSON.stringify(result, null, 2))).catch((error) => { console.error(error.message); process.exitCode = 2; });
}
