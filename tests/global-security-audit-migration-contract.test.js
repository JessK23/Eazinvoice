import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const sql = fs.readFileSync(new URL("../database/migrations/035_global_security_audit.sql", import.meta.url), "utf8");
const manifest = JSON.parse(fs.readFileSync(new URL("../database/migration-manifest-026-034.json", import.meta.url), "utf8"));

test("global security audit migration is registered and role-separated", () => {
  assert.equal(manifest.migrations.includes("035_global_security_audit.sql"), true);
  assert.match(sql, /eazinvoice_global_security_audit_writer/);
  assert.match(sql, /REVOKE UPDATE, DELETE, TRUNCATE/);
  assert.match(sql, /eazinvoice_global_security_audit_events/);
});

test("global security audit migration enforces append-only and hashed references", () => {
  assert.match(sql, /BEFORE UPDATE OR DELETE/);
  assert.match(sql, /target_session_reference char\(64\)/);
  assert.match(sql, /\^\[0-9a-fA-F\]\{64\}\$/);
  assert.match(sql, /ON CONFLICT \(migration_name\) DO NOTHING/);
});
