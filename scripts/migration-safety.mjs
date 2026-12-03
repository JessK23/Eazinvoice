import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const DEFAULT_MANIFEST = "database/migration-manifest-026-034.json";
export const TRACKS_FILE = "database/migration-tracks.json";
export const BLOCKED_MIGRATIONS = new Set(["027_company_bootstrap_authority.sql", "032_tenant_authorization_isolated_candidate.sql", "039_payment_allocation_company_integrity.sql", "042_kyc_authoritative_verification.sql"]);
export const CANDIDATE_RANGE = /^0(?:4[6-9]|5[0-2])_/;
export const MAX_SQL_BYTES = 10 * 1024 * 1024;
export const APPROVED_PSQL_META = new Set(["set", "if", "else", "endif", "gset", "echo"]);

function digest(bytes) { return crypto.createHash("sha256").update(bytes).digest("hex").toUpperCase(); }
function fileDigest(file) { return digest(fs.readFileSync(file)); }
function canonical(value) { return JSON.stringify(value); }

export function loadTrackConfig(root) {
  const file = path.join(root, TRACKS_FILE);
  if (!fs.existsSync(file)) throw new Error(`Migration track definitions are missing: ${file}`);
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!config.tracks || typeof config.tracks !== "object") throw new Error("Migration track definitions are invalid.");
  return config;
}

export function validateManifest(root, manifestPath = DEFAULT_MANIFEST) {
  const absolute = path.resolve(root, manifestPath);
  if (!fs.existsSync(absolute)) throw new Error(`Migration manifest is missing: ${absolute}`);
  const manifest = JSON.parse(fs.readFileSync(absolute, "utf8"));
  if (!Array.isArray(manifest.migrations) || manifest.migrations.length === 0) throw new Error("Migration manifest contains no migrations.");
  const seen = new Set();
  const sql = [];
  const verifiedFiles = new Map();
  for (const entry of manifest.migrations) {
    if (typeof entry !== "string" || path.basename(entry) !== entry || !entry.endsWith(".sql")) throw new Error(`Invalid migration manifest entry: ${entry}`);
    if (seen.has(entry)) throw new Error(`Duplicate migration manifest entry: ${entry}`);
    if (CANDIDATE_RANGE.test(entry)) throw new Error(`Candidate migration is not approved: ${entry}`);
    const file = path.join(root, "database", "migrations", entry);
    if (!fs.existsSync(file)) throw new Error(`Manifest migration is missing: ${entry}`);
    seen.add(entry);
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`Migration is not a regular file: ${entry}`);
    if (stat.size > MAX_SQL_BYTES) throw new Error(`Migration exceeds the maximum verified size: ${entry}`);
    const bytes = fs.readFileSync(file);
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (bytes.includes(0)) throw new Error(`Migration contains an embedded NUL byte: ${entry}`);
    verifiedFiles.set(entry, bytes);
    sql.push({ file: entry, sha256: digest(bytes), bytes });
  }
  const ledgerNames = manifest.ledgerNames ?? {};
  const aliases = new Map();
  for (const [file, ledger] of Object.entries(ledgerNames)) {
    if (!seen.has(file)) throw new Error(`Ledger alias references a migration absent from the manifest: ${file}`);
    if (typeof ledger !== "string" || !ledger.trim()) throw new Error(`Invalid ledger alias for ${file}`);
    if (aliases.has(ledger) && aliases.get(ledger) !== file) throw new Error(`Conflicting ledger alias: ${ledger}`);
    aliases.set(ledger, file);
  }
  const normalized = {
    manifestPath: path.relative(root, absolute).replaceAll("\\", "/"),
    manifestSha256: fileDigest(absolute),
    migrations: sql.map(({ file, sha256 }) => ({ file, sha256 })),
    ledgerNames: Object.fromEntries(Object.entries(ledgerNames).sort(([a], [b]) => a.localeCompare(b))),
  };
  return { manifest, absolute, sha256: normalized.manifestSha256, normalized, verifiedFiles };
}

export function validateSqlDirectives(plan) {
  for (const migration of plan.manifest.normalized.migrations) {
    const entry = plan.manifest.manifest.migrations.find((name) => name === migration.file);
    if (!entry) throw new Error(`Verified migration is missing from the plan: ${migration.file}`);
  }
  for (const migration of plan.manifest.normalized.migrations) {
    const bytes = plan.manifest.verifiedFiles.get(migration.file);
    if (!bytes) throw new Error(`Verified migration bytes are missing: ${migration.file}`);
    if (bytes.includes(0)) throw new Error(`Migration contains an embedded NUL byte: ${migration.file}`);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (digest(bytes) !== migration.sha256) throw new Error(`Migration changed during verification: ${migration.file}`);
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*\\([A-Za-z]+)/);
      if (match && !APPROVED_PSQL_META.has(match[1].toLowerCase())) throw new Error(`Unsupported psql directive in migration: ${migration.file}`);
    }
  }
  return true;
}

export function classifyMigrationTransactionCompatibility(plan) {
  const results = [];
  for (const migration of plan.manifest.normalized.migrations) {
    const bytes = plan.manifest.verifiedFiles.get(migration.file);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const stripped = text.replace(/--[^\r\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    const explicit = /(^|[;\s])(?:BEGIN|COMMIT|ROLLBACK)\s*(?:;|$)/im.test(stripped);
    const incompatible = /CREATE\s+INDEX\s+CONCURRENTLY|DROP\s+INDEX\s+CONCURRENTLY|REINDEX\s+CONCURRENTLY|\bVACUUM\b/i.test(stripped);
    results.push({ migration: migration.file, explicitTransactionControl: explicit, transactionIncompatibleOperation: incompatible, compatibleWithExternalWrapper: !explicit && !incompatible });
  }
  return results;
}

export function buildVerifiedSqlSnapshot(plan) {
  validateSqlDirectives(plan);
  const chunks = [];
  for (const migration of plan.manifest.normalized.migrations) {
    const bytes = plan.manifest.verifiedFiles.get(migration.file);
    if (!bytes) throw new Error(`Verified migration bytes are missing: ${migration.file}`);
    if (digest(bytes) !== migration.sha256) throw new Error(`Migration changed before dispatch: ${migration.file}`);
    chunks.push(Buffer.from(`-- EAZINVOICE VERIFIED MIGRATION ${migration.file}\n`, "utf8"), bytes, Buffer.from("\n", "utf8"));
  }
  return Buffer.concat(chunks);
}

export function buildMigrationControlScript(plan) {
  validateSqlDirectives(plan);
  const incompatible = classifyMigrationTransactionCompatibility(plan).filter((item) => !item.compatibleWithExternalWrapper);
  if (incompatible.length) throw new Error(`Migration transaction compatibility is unresolved: ${incompatible.map((item) => item.migration).join(", ")}`);
  const lines = [
    "\\set ON_ERROR_STOP on",
    "select case when pg_try_advisory_lock(852004021) then 1 else 0 end as migration_lock_acquired \\gset",
    "\\if :migration_lock_acquired",
    "create table if not exists eazinvoice_migrations (id bigserial primary key, migration_name text not null unique, applied_at timestamptz not null default now());",
  ];
  for (const migration of plan.manifest.normalized.migrations) {
    const ledger = plan.manifest.manifest.ledgerNames?.[migration.file] || migration.file.replace(/\.sql$/, "");
    const escaped = ledger.replaceAll("'", "''");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(plan.manifest.verifiedFiles.get(migration.file));
    lines.push(`select case when exists (select 1 from eazinvoice_migrations where migration_name = '${escaped}') then 1 else 0 end as migration_applied \\gset`);
    lines.push("\\if :migration_applied");
    lines.push(`\\echo Skipping applied migration: ${migration.file} (${ledger})`);
    lines.push("\\else");
    lines.push(`\\echo Applying verified migration: ${migration.file} (${ledger})`);
    lines.push("begin;");
    lines.push(text);
    lines.push(`insert into eazinvoice_migrations (migration_name) values ('${escaped}');`);
    lines.push("commit;");
    lines.push("\\endif");
  }
  lines.push("select pg_advisory_unlock(852004021);");
  lines.push("\\else");
  lines.push("select 1 / 0;");
  lines.push("\\endif");
  return Buffer.from(lines.join("\n") + "\n", "utf8");
}

export function buildApprovedChildEnvironment(source = process.env) {
  const allowed = new Set(["SystemRoot", "WINDIR", "PATH", "PATHEXT", "LANG", "LC_ALL"]);
  const env = {};
  for (const key of allowed) if (source[key]) env[key] = source[key];
  return env;
}

export function buildMigrationPlan(root, trackName) {
  if (!trackName) throw new Error("An explicit migration track is required.");
  const config = loadTrackConfig(root);
  const track = config.tracks[trackName];
  if (!track) throw new Error(`Unknown migration track: ${trackName}`);
  const manifest = validateManifest(root, track.manifest);
  const normalized = {
    trackName,
    targetDatabase: track.targetDatabase ?? null,
    executionScope: track.executionScope ?? null,
    blockedMigrations: [...new Set(Array.isArray(track.blockedMigrations) ? track.blockedMigrations : [])].sort(),
    manifest: manifest.normalized,
  };
  return { config, track, manifest, normalized, digest: digest(Buffer.from(canonical(normalized), "utf8")) };
}

export function verifyApproval(plan, approval, { publicKeyPem, targetDatabase, now = new Date() } = {}) {
  if (!approval || typeof approval !== "object") throw new Error("Migration execution approval is missing.");
  if (!publicKeyPem) throw new Error("Migration approval public key is missing.");
  if (approval.planDigest !== plan.digest) throw new Error("Migration approval does not match the canonical plan digest.");
  if (!targetDatabase || approval.targetDatabase !== targetDatabase) throw new Error("Migration approval target database mismatch.");
  if (!Array.isArray(approval.scope) || !approval.scope.includes("migrate")) throw new Error("Migration approval scope is insufficient.");
  const expiry = Date.parse(approval.expiresAt ?? "");
  if (!Number.isFinite(expiry) || expiry <= now.getTime()) throw new Error("Migration approval is missing or expired.");
  if (typeof approval.signature !== "string" || !approval.signature) throw new Error("Migration approval signature is missing.");
  const signed = canonical({ planDigest: approval.planDigest, targetDatabase: approval.targetDatabase, scope: approval.scope, expiresAt: approval.expiresAt, keyId: approval.keyId ?? null });
  if (!crypto.verify(null, Buffer.from(signed, "utf8"), publicKeyPem, Buffer.from(approval.signature, "base64"))) throw new Error("Migration approval signature is invalid.");
  return true;
}

// Operational callers must obtain this from an independently protected platform trust store.
// Repository/environment-supplied public keys are deliberately not accepted as trust anchors.
export function requireProtectedTrustAnchor() {
  throw new Error("No independently protected migration trust anchor is provisioned; migration execution is disabled.");
}

export function parseAndValidateDatabaseTarget(databaseUrl, expected) {
  if (!databaseUrl || typeof databaseUrl !== "string") throw new Error("DATABASE_URL is missing.");
  if (!expected || !expected.host || !expected.port || !expected.database || !expected.role) throw new Error("Complete approved database target is required.");
  let parsed;
  try { parsed = new URL(databaseUrl); } catch { throw new Error("DATABASE_URL is invalid."); }
  if (!/^postgres(?:ql)?:$/.test(parsed.protocol)) throw new Error("DATABASE_URL must use PostgreSQL.");
  const host = parsed.hostname.toLowerCase();
  const port = Number(parsed.port || 5432);
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  const role = decodeURIComponent(parsed.username || "");
  if (host !== String(expected.host).toLowerCase() || port !== Number(expected.port) || database !== expected.database || role !== expected.role) throw new Error("DATABASE_URL does not match the approved database target.");
  if (parsed.searchParams.has("service") || parsed.searchParams.has("options")) throw new Error("DATABASE_URL contains an unsupported connection override.");
  return { host, port, database, role, tls: parsed.searchParams.get("sslmode") || null };
}

export function validateTrack(root, trackName, { forExecution = false, approval, publicKeyPem, targetDatabase, now } = {}) {
  const plan = buildMigrationPlan(root, trackName);
  const { track, manifest } = plan;
  if (track.manifestSha256 && track.manifestSha256.toUpperCase() !== manifest.sha256) throw new Error("Migration manifest checksum does not match the selected track.");
  const blocked = new Set(track.blockedMigrations ?? []);
  const presentBlocked = manifest.manifest.migrations.filter((name) => blocked.has(name) || BLOCKED_MIGRATIONS.has(name));
  if (presentBlocked.length) throw new Error(`Selected migration track contains blocked migrations: ${presentBlocked.join(", ")}`);
  if (track.approvedForExecution !== true) throw new Error(`Migration track is not approved for execution: ${trackName}`);
  if (forExecution) verifyApproval(plan, approval, { publicKeyPem, targetDatabase, now });
  return plan;
}

export function runOfflinePreflight(root, trackName) { return validateTrack(root, trackName); }
