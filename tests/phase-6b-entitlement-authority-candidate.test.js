import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migration = await readFile("database/migrations/051_company_entitlement_authority_candidate.sql", "utf8");

test("entitlement candidate is isolated and least privileged", () => {
  assert.match(migration, /CREATE ROLE eazinvoice_entitlement_reader NOLOGIN NOSUPERUSER NOBYPASSRLS/);
  assert.match(migration, /SET search_path = pg_catalog, public/g);
  assert.match(migration, /REVOKE ALL ON FUNCTION[\s\S]*FROM PUBLIC, eazinvoice_tenant_runtime/);
  assert.doesNotMatch(migration, /app\.rls_bypass/);
  assert.doesNotMatch(migration, /GRANT EXECUTE[\s\S]*eazinvoice_tenant_runtime/);
});

test("entitlement candidate binds subscription and usage to an authorized company", () => {
  assert.match(migration, /eazinvoice_entitlement_context_valid/);
  assert.match(migration, /s\.user_id = p_user_id[\s\S]*s\.business_id = p_business_id/);
  assert.match(migration, /c\.company_id = p_business_id/);
  assert.match(migration, /i\.company_id = p_business_id/);
  assert.match(migration, /tm\.company_id = p_business_id/);
  assert.match(migration, /ti\.business_id = p_business_id/);
});

test("candidate remains outside the authoritative manifest and is not executable here", async () => {
  const manifest = await readFile("database/migration-manifest-026-034.json", "utf8");
  assert.doesNotMatch(manifest, /051_company_entitlement_authority_candidate/);
  assert.match(migration, /Intentionally not added to the authoritative migration manifest/);
});
