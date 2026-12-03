import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const sql = fs.readFileSync(new URL("../database/migrations/035_global_security_audit.sql", import.meta.url), "utf8");

test("tenant runtime receives only migration-ledger read access", () => {
  assert.match(sql, /GRANT USAGE ON SCHEMA public TO eazinvoice_tenant_runtime/);
  assert.match(sql, /GRANT SELECT ON TABLE public\.eazinvoice_migrations TO eazinvoice_tenant_runtime/);
  assert.match(sql, /REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public\.eazinvoice_migrations FROM eazinvoice_tenant_runtime/);
});

test("schema validation grant does not grant migration ownership or execution", () => {
  assert.doesNotMatch(sql, /ALTER TABLE public\.eazinvoice_migrations OWNER TO eazinvoice_tenant_runtime/i);
  assert.doesNotMatch(sql, /GRANT ALL .*eazinvoice_tenant_runtime/i);
  assert.match(sql, /eazinvoice_migrations/);
});
