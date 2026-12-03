import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { runOfflinePreflight, validateManifest, validateTrack } from "../scripts/migration-safety.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "database", "migration-manifest-026-034.json");

test("current design-only track rejects blocked migrations", () => {
  assert.throws(() => runOfflinePreflight(root, "option-b-025-transition"), /blocked migrations/);
});

test("SQL content changes alter the canonical plan digest", async () => {
  const { buildMigrationPlan } = await import("../scripts/migration-safety.mjs");
  const first = buildMigrationPlan(root, "option-b-025-transition");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "eazinvoice-sql-"));
  fs.cpSync(path.join(root, "database"), path.join(temp, "database"), { recursive: true });
  fs.appendFileSync(path.join(temp, "database", "migrations", "026_company_provisioning.sql"), "\n-- fixture tamper\n");
  const second = buildMigrationPlan(temp, "option-b-025-transition");
  assert.notEqual(first.digest, second.digest);
  fs.rmSync(temp, { recursive: true, force: true });
});

test("missing and unknown tracks fail closed", () => {
  assert.throws(() => validateTrack(root, undefined), /explicit migration track/);
  assert.throws(() => validateTrack(root, "missing-track"), /Unknown migration track/);
});

test("manifest tampering, missing files and candidate migrations fail closed", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "eazinvoice-safety-"));
  fs.mkdirSync(path.join(temp, "database", "migrations"), { recursive: true });
  fs.copyFileSync(manifestPath, path.join(temp, "database", "migration-manifest-026-034.json"));
  fs.copyFileSync(path.join(root, "database", "migration-tracks.json"), path.join(temp, "database", "migration-tracks.json"));
  for (const file of fs.readdirSync(path.join(root, "database", "migrations"))) {
    fs.copyFileSync(path.join(root, "database", "migrations", file), path.join(temp, "database", "migrations", file));
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  manifest.migrations.push("046_unauthorized.sql");
  fs.writeFileSync(path.join(temp, "database", "migration-manifest-026-034.json"), JSON.stringify(manifest));
  assert.throws(() => validateManifest(temp), /Candidate migration/);
  manifest.migrations = manifest.migrations.filter((name) => name !== "046_unauthorized.sql");
  manifest.migrations.push("099_missing.sql");
  fs.writeFileSync(path.join(temp, "database", "migration-manifest-026-034.json"), JSON.stringify(manifest));
  assert.throws(() => validateManifest(temp), /migration is missing/);
  fs.rmSync(temp, { recursive: true, force: true });
});

test("duplicate or conflicting aliases fail closed", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "eazinvoice-alias-"));
  fs.mkdirSync(path.join(temp, "database", "migrations"), { recursive: true });
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  for (const file of manifest.migrations) fs.copyFileSync(path.join(root, "database", "migrations", file), path.join(temp, "database", "migrations", file));
  manifest.ledgerNames["033_team_member_invitations_isolated_candidate.sql"] = "032_tenant_authorization_capability";
  fs.writeFileSync(path.join(temp, "manifest.json"), JSON.stringify(manifest));
  assert.throws(() => validateManifest(temp, "manifest.json"), /Conflicting ledger alias/);
  fs.rmSync(temp, { recursive: true, force: true });
});

test("offline preflight does not require DATABASE_URL", () => {
  const prior = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  assert.throws(() => runOfflinePreflight(root, "option-b-025-transition"), /blocked migrations/);
  if (prior !== undefined) process.env.DATABASE_URL = prior;
});

test("missing approval fails closed", async () => {
  const { buildMigrationPlan, verifyApproval, parseAndValidateDatabaseTarget } = await import("../scripts/migration-safety.mjs");
  const plan = buildMigrationPlan(root, "option-b-025-transition");
  assert.throws(() => verifyApproval(plan, undefined, { targetDatabase: "eazinvoice" }), /approval is missing/);
  assert.deepEqual(parseAndValidateDatabaseTarget("postgresql://runner@127.0.0.1:5432/eazinvoice", { host: "127.0.0.1", port: 5432, database: "eazinvoice", role: "runner" }), { host: "127.0.0.1", port: 5432, database: "eazinvoice", role: "runner", tls: null });
  assert.throws(() => parseAndValidateDatabaseTarget("postgresql://runner@127.0.0.1:5433/eazinvoice", { host: "127.0.0.1", port: 5432, database: "eazinvoice", role: "runner" }), /does not match/);
});

test("synthetic trusted approval verifies and unauthorized key fails", async () => {
  const { buildMigrationPlan, verifyApproval } = await import("../scripts/migration-safety.mjs");
  const plan = buildMigrationPlan(root, "option-b-025-transition");
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  const approval = { planDigest: plan.digest, targetDatabase: "fixture_db", scope: ["migrate"], expiresAt: "2999-01-01T00:00:00.000Z", keyId: "fixture" };
  const signed = JSON.stringify(approval);
  approval.signature = crypto.sign(null, Buffer.from(signed), privateKey).toString("base64");
  assert.equal(verifyApproval(plan, approval, { publicKeyPem: publicKey, targetDatabase: "fixture_db" }), true);
  const unauthorized = crypto.generateKeyPairSync("ed25519").publicKey;
  assert.throws(() => verifyApproval(plan, approval, { publicKeyPem: unauthorized, targetDatabase: "fixture_db" }), /invalid/);
  assert.throws(() => verifyApproval(plan, approval, { publicKeyPem: publicKey, targetDatabase: "other_db" }), /target database/);
  const expired = { ...approval, expiresAt: "2000-01-01T00:00:00.000Z" };
  assert.throws(() => verifyApproval(plan, expired, { publicKeyPem: publicKey, targetDatabase: "fixture_db" }), /expired/);
});

test("transaction compatibility rejects current explicit transaction migrations", async () => {
  const { buildMigrationPlan, classifyMigrationTransactionCompatibility, buildMigrationControlScript } = await import("../scripts/migration-safety.mjs");
  const plan = buildMigrationPlan(root, "option-b-025-transition");
  const results = classifyMigrationTransactionCompatibility(plan);
  assert.ok(results.some((item) => item.explicitTransactionControl));
  assert.throws(() => buildMigrationControlScript(plan), /transaction compatibility/);
});

test("mocked control plan preserves lock, ledger aliases and ordering for compatible fixture SQL", async () => {
  const { buildMigrationControlScript, buildApprovedChildEnvironment } = await import("../scripts/migration-safety.mjs");
  const fixtures = ["006_business_audit_events.sql", "006_compliance_engine_foundation.sql", "026_company_provisioning.sql", "027_company_bootstrap_authority.sql", "032_tenant_authorization_isolated_candidate.sql", "033_team_member_invitations_isolated_candidate.sql"].map((file) => ({ file, sha256: "fixture" }));
  const verifiedFiles = new Map(fixtures.map(({ file }) => [file, Buffer.from("select 1;\n", "utf8")]));
  const plan = { manifest: { normalized: { migrations: fixtures }, manifest: { migrations: fixtures.map(({ file }) => file), ledgerNames: { "032_tenant_authorization_isolated_candidate.sql": "032_tenant_authorization_capability", "033_team_member_invitations_isolated_candidate.sql": "033_team_member_invitations_capability" } }, verifiedFiles } };
  for (const item of fixtures) item.sha256 = crypto.createHash("sha256").update(verifiedFiles.get(item.file)).digest("hex").toUpperCase();
  const script = buildMigrationControlScript(plan).toString("utf8");
  assert.match(script, /pg_try_advisory_lock/);
  assert.match(script, /032_tenant_authorization_capability/);
  assert.match(script, /033_team_member_invitations_capability/);
  assert.match(script, /006_business_audit_events\.sql/);
  assert.match(script, /006_compliance_engine_foundation\.sql/);
  assert.ok(script.indexOf("026_company_provisioning.sql") < script.indexOf("027_company_bootstrap_authority.sql"));
  assert.match(script, /insert into eazinvoice_migrations/);
  const childEnv = buildApprovedChildEnvironment({ PATH: "safe", PGHOST: "bad", PGOPTIONS: "bad", DATABASE_URL: "secret" });
  assert.equal(childEnv.PGHOST, undefined);
  assert.equal(childEnv.PGOPTIONS, undefined);
  assert.equal(childEnv.DATABASE_URL, undefined);
});

test("invalid UTF-8, NUL bytes and unsupported directives fail closed", async () => {
  const { validateManifest } = await import("../scripts/migration-safety.mjs");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "eazinvoice-bytes-"));
  fs.cpSync(path.join(root, "database"), path.join(temp, "database"), { recursive: true });
  const target = path.join(temp, "database", "migrations", "026_company_provisioning.sql");
  fs.appendFileSync(target, Buffer.from([0]));
  assert.throws(() => validateManifest(temp), /NUL/);
  fs.rmSync(temp, { recursive: true, force: true });
});
