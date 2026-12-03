import test from "node:test";
import assert from "node:assert/strict";
import { validateDevelopmentPreflight, validateDevelopmentRoleIdentity } from "../apps/api/src/postgres-development-preflight.js";
import fs from "node:fs";

const base = {
  databaseIdentity: { host: "127.0.0.1", port: 5432, database: "eazinvoice_dev", owner: "eazinvoice_owner", serverVersion: "17" },
  expectedDatabase: { host: "127.0.0.1", port: 5432, database: "eazinvoice_dev", owner: "eazinvoice_owner", serverVersion: "17", approvedDatabases: ["eazinvoice_dev"] },
  roles: {
    startupRead: { role: "eazinvoice_startup_read", login: true, inherit: false, replication: false, superuser: false, bypassRls: false, createdb: false, createrole: false, memberships: [] },
    tenantRuntime: { role: "eazinvoice_tenant_runtime", login: true, inherit: false, replication: false, superuser: false, bypassRls: false, createdb: false, createrole: false, memberships: [] },
    globalState: { role: "eazinvoice_global_state_service", login: true, inherit: false, replication: false, superuser: false, bypassRls: false, createdb: false, createrole: false, memberships: [] },
  },
  migrationLedger: ["025_accounting_authority_alignment"],
  requiredMigration: "025_accounting_authority_alignment",
  startupReadPrivileges: { direct: {}, public: {}, effective: { connect: true, schemaUsage: true, migrationLedgerSelect: true } },
};

test("development preflight accepts an exact restricted synthetic identity", () => {
  assert.deepEqual(validateDevelopmentPreflight(base), { ok: true, database: "eazinvoice_dev", requiredMigration: "025_accounting_authority_alignment" });
});

for (const [label, mutate] of [
  ["database identity", (value) => { value.databaseIdentity.database = "other"; }],
  ["role identity", (value) => { value.roles.startupRead.role = "postgres"; }],
  ["privileged role", (value) => { value.roles.tenantRuntime.bypassRls = true; }],
  ["missing ledger", (value) => { value.migrationLedger = []; }],
  ["tenant privilege", (value) => { value.startupReadPrivileges.effective.tenantTables = true; }],
]) {
  test(`development preflight rejects ${label}`, () => {
    const value = structuredClone(base);
    mutate(value);
    assert.throws(() => validateDevelopmentPreflight(value), /Development PostgreSQL preflight failed/);
  });
}

test("role validation rejects missing identity", () => {
  assert.throws(() => validateDevelopmentRoleIdentity(undefined, "startupRead"), /Development PostgreSQL preflight failed/);
});

test("preflight rejects missing security fields and PUBLIC privileges", () => {
  const missing = structuredClone(base);
  delete missing.roles.startupRead.login;
  assert.throws(() => validateDevelopmentPreflight(missing), /explicit boolean/);
  const publicGrant = structuredClone(base);
  publicGrant.startupReadPrivileges.public.select = true;
  assert.throws(() => validateDevelopmentPreflight(publicGrant), /PUBLIC privilege/);
});

test("startup-read migration is grant-minimal and does not create roles or databases", () => {
  const sql = fs.readFileSync(new URL("../database/migrations/053_startup_read_role.sql", import.meta.url), "utf8");
  assert.match(sql, /GRANT CONNECT ON DATABASE/);
  assert.match(sql, /GRANT USAGE ON SCHEMA public/);
  assert.match(sql, /GRANT SELECT ON TABLE public\.eazinvoice_migrations/);
  assert.match(sql, /REVOKE ALL ON ALL TABLES IN SCHEMA public/);
  assert.doesNotMatch(sql, /CREATE ROLE|CREATE DATABASE/i);
  assert.doesNotMatch(sql, /GRANT ALL/i);
});
