import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const server = fs.readFileSync(new URL("../apps/api/src/server.js", import.meta.url), "utf8");
const adapter = fs.readFileSync(new URL("../apps/api/src/postgres-persistence-adapter.js", import.meta.url), "utf8");
const rls = fs.readFileSync(new URL("../database/migrations/022_production_data_integrity_rls.sql", import.meta.url), "utf8");

test("current architecture documents the global state startup dependency", () => {
  assert.match(server, /createPostgresPersistenceAdapter/);
  assert.match(adapter, /explicit global-state service/);
  assert.match(adapter, /globalStateService\.load/);
  assert.match(rls, /eazinvoice_state_documents_service_only/);
  assert.match(rls, /eazinvoice_rls_bypass/);
});

test("tenant runtime is not granted RLS bypass by the state-document architecture", () => {
  assert.doesNotMatch(rls, /GRANT\s+.*BYPASSRLS/i);
  assert.doesNotMatch(fs.readFileSync(new URL("../database/migrations/035_global_security_audit.sql", import.meta.url), "utf8"), /BYPASSRLS.*eazinvoice_tenant_runtime/i);
});
