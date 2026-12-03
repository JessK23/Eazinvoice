import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const EXPECTED_SCHEMA = "eazinvoice.acceptance-baseline.v2";
export const EXPECTED_REPOSITORY = "C:/Users/Jess/Documents/eazinvoice";
export const EXPECTED_BRANCH = "eazinvoice/database-integration";
export const EXPECTED_HEAD = "276183ef1335572d0b1ed87157dbbf3b1e69509f";
export const AUTHORIZED_POST_SNAPSHOT = new Set([
  "scripts/verify-acceptance-baseline.mjs",
  "tests/acceptance-baseline-verifier.test.mjs",
]);

function failure(code, detail = "") {
  const error = new Error(`${code}${detail ? `: ${detail}` : ""}`);
  error.code = code;
  return error;
}

function normalizedRelative(value) {
  if (typeof value !== "string" || !value.trim()) throw failure("INVALID_PATH");
  const raw = value.replaceAll("\\", "/");
  if (path.posix.isAbsolute(raw) || /^[A-Za-z]:\//.test(raw)) throw failure("ABSOLUTE_PATH");
  const normalized = path.posix.normalize(raw);
  if (normalized === "." || normalized === ".." || normalized.startsWith("../")) throw failure("PATH_TRAVERSAL");
  if (normalized.includes("\0")) throw failure("INVALID_PATH");
  return normalized;
}

function safePath(root, relative) {
  const normalized = normalizedRelative(relative);
  const rootPath = path.resolve(root);
  const target = path.resolve(rootPath, normalized);
  const prefix = `${rootPath}${path.sep}`;
  if (target !== rootPath && !target.startsWith(prefix)) throw failure("REPOSITORY_ESCAPE", normalized);
  return { normalized, target };
}

function isExcluded(relative, rules) {
  const p = relative.toLowerCase();
  return rules.some((rule) => {
    const r = String(rule || "").replaceAll("\\", "/").toLowerCase();
    if (!r) return false;
    if (r.startsWith("**/")) return p.includes(r.slice(3));
    if (r.endsWith("/**")) return p === r.slice(0, -3) || p.startsWith(r.slice(0, -2));
    if (r.startsWith("*.")) return p.endsWith(r.slice(1));
    return p === r || p.startsWith(`${r}/`);
  });
}

function assertRegularNonSymlink(root, relative) {
  const { normalized, target } = safePath(root, relative);
  let stat;
  try { stat = fs.lstatSync(target); } catch { throw failure("MISSING_FILE", normalized); }
  if (!stat.isFile() || stat.isSymbolicLink()) throw failure("UNSAFE_FILE", normalized);
  return { normalized, target };
}

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").toUpperCase();
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (error) { throw failure("INVALID_JSON", error.message); }
}

export function inventoryPathFromArguments(args) {
  const values = [];
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument !== "--inventory") throw failure("UNKNOWN_OPTION", argument);
    if (values.length) throw failure("DUPLICATE_INVENTORY_ARGUMENT");
    const value = args[index + 1];
    if (!value || value.startsWith("-")) throw failure("MISSING_INVENTORY_ARGUMENT");
    values.push(value);
    index += 1;
  }
  return values[0] || "docs/acceptance-baseline/BASELINE_FILE_MANIFEST_V2_PROPOSED.json";
}

function resolveInventoryPath(root, relative) {
  const normalized = normalizedRelative(relative);
  if (!normalized.toLowerCase().endsWith(".json")) throw failure("INVALID_INVENTORY_PATH", normalized);
  return assertRegularNonSymlink(root, normalized).target;
}

function assertInventory(inventory) {
  if (!inventory || typeof inventory !== "object") throw failure("INVALID_INVENTORY");
  if (inventory.schema_version !== EXPECTED_SCHEMA) throw failure("UNSUPPORTED_SCHEMA", String(inventory.schema_version || ""));
  if (inventory.snapshot_status !== "PROPOSED_NOT_APPROVED") throw failure("INVALID_SNAPSHOT_STATUS");
  for (const field of ["repository", "branch", "head", "files", "migrations", "excluded_path_rules"]) {
    if (!(field in inventory)) throw failure("MISSING_INVENTORY_FIELD", field);
  }
  if (!Array.isArray(inventory.files) || !inventory.files.length) throw failure("INVALID_FILE_SCOPE");
  if (!inventory.migrations || !Array.isArray(inventory.migrations.ordered)) throw failure("INVALID_MIGRATION_SCOPE");
  // A closed scope and explicit post-snapshot authorization are required to detect additions safely.
  if (!Array.isArray(inventory.scope_roots) || !Array.isArray(inventory.authorized_post_snapshot_files)) {
    throw failure("AMBIGUOUS_SCOPE", "scope_roots and authorized_post_snapshot_files are required");
  }
}

function assertUniquePaths(entries) {
  const seen = new Map();
  for (const entry of entries) {
    const normalized = normalizedRelative(entry.path);
    const key = normalized.toLowerCase();
    if (seen.has(key)) throw failure("DUPLICATE_PATH", normalized);
    seen.set(key, normalized);
    if (typeof entry.hash !== "string" || !/^[a-f0-9]{64}$/i.test(entry.hash)) throw failure("INVALID_HASH", normalized);
    if (entry.inclusion !== "include") throw failure("INVALID_INCLUSION", normalized);
  }
}

function assertMigrations(root, inventory) {
  const manifestRelative = normalizedRelative(inventory.migrations.manifest_path);
  const manifestFile = assertRegularNonSymlink(root, manifestRelative);
  if (sha256(manifestFile.target) !== String(inventory.migrations.manifest_sha256 || "").toUpperCase()) throw failure("MANIFEST_HASH_MISMATCH", manifestRelative);
  const actualManifest = readJson(manifestFile.target);
  const expected = inventory.migrations.ordered;
  const actual = actualManifest.migrations;
  if (!Array.isArray(actual) || actual.length !== expected.length) throw failure("MIGRATION_COUNT_MISMATCH");
  const seen = new Set();
  expected.forEach((entry, index) => {
    const expectedPath = normalizedRelative(entry.path);
    const expectedName = path.posix.basename(expectedPath);
    if (actual[index] !== expectedName || entry.order !== index + 1 || entry.manifest_membership !== true || entry.inclusion !== "include") throw failure("MIGRATION_ORDER_MISMATCH", expectedName);
    const key = expectedName.toLowerCase();
    if (seen.has(key)) throw failure("DUPLICATE_MIGRATION", expectedName);
    seen.add(key);
    const file = assertRegularNonSymlink(root, expectedPath);
    if (sha256(file.target) !== String(entry.hash || "").toUpperCase()) throw failure("MIGRATION_HASH_MISMATCH", expectedName);
  });
  if (!expected.some((e) => e.path.endsWith("/006_business_audit_events.sql")) || !expected.some((e) => e.path.endsWith("/006_compliance_engine_foundation.sql"))) throw failure("MISSING_DUPLICATE_006");
  if (!expected.some((e) => e.path.endsWith("/032_tenant_authorization_isolated_candidate.sql")) || !expected.some((e) => e.path.endsWith("/033_team_member_invitations_isolated_candidate.sql"))) throw failure("WRONG_032_033_VARIANT");
  return expected.length;
}

function assertNoUnexpectedScopeFiles(root, inventory) {
  const declared = new Set(inventory.files.map((e) => normalizedRelative(e.path).toLowerCase()));
  const allowed = new Set(inventory.authorized_post_snapshot_files.map(normalizedRelative).map((p) => p.toLowerCase()));
  const excludedExceptions = new Set((inventory.excluded_path_exceptions || []).map(normalizedRelative).map((p) => p.toLowerCase()));
  for (const scope of inventory.scope_roots) {
    const { normalized, target } = safePath(root, scope);
    if (!fs.existsSync(target)) throw failure("MISSING_SCOPE_ROOT", normalized);
    const walk = (dir) => {
      for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, item.name);
        const rel = path.relative(root, full).replaceAll("\\", "/");
        if (item.isSymbolicLink()) throw failure("UNSAFE_FILE", rel);
        if (item.isDirectory()) walk(full);
        else if (item.isFile() && !declared.has(rel.toLowerCase()) && !allowed.has(rel.toLowerCase()) && !excludedExceptions.has(rel.toLowerCase()) && !isExcluded(rel, inventory.excluded_path_rules)) throw failure("UNEXPECTED_FILE", rel);
      }
    };
    walk(target);
  }
}

export function verifySnapshot({ root, inventoryPath, gitIdentity, authorizedPostSnapshotFiles = [...AUTHORIZED_POST_SNAPSHOT] }) {
  const inventory = readJson(inventoryPath);
  assertInventory(inventory);
  if (inventory.repository.replaceAll("\\", "/") !== EXPECTED_REPOSITORY) throw failure("REPOSITORY_MISMATCH");
  if (inventory.branch !== EXPECTED_BRANCH || inventory.head !== EXPECTED_HEAD) throw failure("RECORDED_IDENTITY_MISMATCH");
  if (gitIdentity && (gitIdentity.branch !== inventory.branch || gitIdentity.head !== inventory.head)) throw failure("CURRENT_IDENTITY_MISMATCH");
  assertUniquePaths(inventory.files);
  for (const entry of inventory.files) {
    if (isExcluded(entry.path, inventory.excluded_path_rules) && !(inventory.excluded_path_exceptions || []).map(normalizedRelative).map((p) => p.toLowerCase()).includes(normalizedRelative(entry.path).toLowerCase())) throw failure("EXCLUDED_PATH_INCLUDED", normalizedRelative(entry.path));
    const file = assertRegularNonSymlink(root, entry.path);
    if (sha256(file.target) !== entry.hash.toUpperCase()) throw failure("HASH_MISMATCH", file.normalized);
  }
  const migrationCount = assertMigrations(root, inventory);
  const allowed = new Set([...inventory.authorized_post_snapshot_files, ...authorizedPostSnapshotFiles].map(normalizedRelative).map((p) => p.toLowerCase()));
  for (const file of allowed) if (isExcluded(file, inventory.excluded_path_rules)) throw failure("AUTHORIZED_PATH_EXCLUDED", file);
  assertNoUnexpectedScopeFiles(root, { ...inventory, authorized_post_snapshot_files: [...allowed] });
  return { status: "BASELINE INTEGRITY PASS", filesChecked: inventory.files.length, migrationsChecked: migrationCount, failures: 0, note: "This is not security, database, accounting or production acceptance." };
}

function gitIdentityFromEnvironment() {
  return { branch: process.env.EAZINVOICE_BASELINE_BRANCH || EXPECTED_BRANCH, head: process.env.EAZINVOICE_BASELINE_HEAD || EXPECTED_HEAD };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  try {
    const root = process.cwd();
    const inventoryPath = resolveInventoryPath(root, inventoryPathFromArguments(process.argv.slice(2)));
    const result = verifySnapshot({ root, inventoryPath, gitIdentity: gitIdentityFromEnvironment() });
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error(JSON.stringify({ status: "BASELINE INTEGRITY FAIL", failures: 1, category: error.code || "VERIFICATION_ERROR" }));
    process.exitCode = 1;
  }
}
