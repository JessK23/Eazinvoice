import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { validatePreflightTarget, verifyManifestLedger, runReadOnlyVerification } from "../scripts/phase-2b-readonly-verifier.mjs";

const target = { environment: "render-staging", host: "db.example", port: 5432, database: "acceptance", role: "eazinvoice_startup_read", tlsMode: "verify-full", ca: "-----BEGIN CERTIFICATE-----\nsynthetic\n-----END CERTIFICATE-----" };

test("preflight rejects missing, production, mismatched and insecure targets", () => {
  assert.throws(() => validatePreflightTarget({}), /Unsupported|Explicit target/);
  assert.throws(() => validatePreflightTarget({ ...target, environment: "render-production" }), /Unsupported|Production/);
  assert.throws(() => validatePreflightTarget({ ...target, allowedDatabase: "other" }), /database/);
  assert.throws(() => validatePreflightTarget({ ...target, tlsMode: "require" }), /verify-full/);
});

test("manifest ledger comparison accepts aliases and rejects unexpected state", () => {
  const manifest = JSON.parse(fs.readFileSync("database/migration-manifest-026-034.json", "utf8"));
  const ledger = manifest.migrations.map((file) => ({ migration_name: manifest.ledgerNames?.[file] || file.replace(/\.sql$/, "") }));
  assert.equal(verifyManifestLedger({ manifestPath: "database/migration-manifest-026-034.json", ledger }).expectedCount, 46);
  assert.throws(() => verifyManifestLedger({ manifestPath: "database/migration-manifest-026-034.json", ledger: ledger.slice(0, -1) }), /does not match/);
});

test("read-only verification fails closed before accepting bad identity", async () => {
  const client = { async query(sql) { if (sql === "BEGIN READ ONLY" || sql === "ROLLBACK") return { rows: [] }; return { rows: [{ database_name: "wrong", session_user: target.role, current_user: target.role, server_version_num: 170000 }] }; } };
  await assert.rejects(() => runReadOnlyVerification({ target, client }), /identity mismatch/);
});

test("read-only verification rejects missing roles and unprotected tenant tables", async () => {
  const responses = {
    roles: { rows: [{ rolname: target.role, rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: false, rolreplication: false }] },
    memberships: { rows: [] },
    tables: { rows: [{ table_name: "tenant_ledger", relrowsecurity: true, relforcerowsecurity: false }] },
    policies: { rows: [] },
    ledger: { rows: [] },
  };
  const client = { async query(sql) {
    if (sql === "BEGIN READ ONLY" || sql === "ROLLBACK") return { rows: [] };
    if (sql.includes("current_database")) return { rows: [{ database_name: target.database, session_user: target.role, current_user: target.role, server_version_num: 170000 }] };
    if (sql.includes("pg_roles")) return responses.roles;
    if (sql.includes("pg_auth_members")) return responses.memberships;
    if (sql.includes("relforcerowsecurity")) return responses.tables;
    if (sql.includes("pg_policies")) return responses.policies;
    return responses.ledger;
  } };
  await assert.rejects(() => runReadOnlyVerification({ target, client }), /Required verification role is missing|RLS or FORCE RLS/);
});

test("read-only verification bounds slow clients and disposes uncertain clients", async () => {
  let destroyed = false;
  const client = { async query(sql) {
    if (sql === "BEGIN READ ONLY") return { rows: [] };
    await new Promise((resolve) => setTimeout(resolve, 30));
    return { rows: [] };
  }, async destroy() { destroyed = true; } };
  await assert.rejects(() => runReadOnlyVerification({ target, client, timeoutMs: 5 }), /timed out/);
  assert.equal(destroyed, true);
});

test("cancellation is fail-closed before inspection continues", async () => {
  const controller = new AbortController();
  controller.abort();
  const client = { async query() { throw new Error("query must not run"); } };
  await assert.rejects(() => runReadOnlyVerification({ target, client, signal: controller.signal }), /cancelled/);
});
