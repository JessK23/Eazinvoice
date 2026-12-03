import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const migration = fs.readFileSync(new URL("../database/migrations/050_capability_bound_rls_remediation_candidate.sql", import.meta.url), "utf8");

test("candidate RLS remediation fails closed for client bypass settings", () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.eazinvoice_rls_bypass\(\)[\s\S]*SELECT false/i);
  assert.doesNotMatch(migration, /eazinvoice_rls_bypass\(\)\s+or\s+business_id\s*=\s*eazinvoice_current_business_id/i);
  assert.match(migration, /eazinvoice_tenant_capability_valid_for_business\(business_id\)/i);
  assert.match(migration, /eazinvoice_bootstrap_context_valid_for_business\(business_id\)/i);
});

test("candidate preserves authenticated bootstrap identity and transaction ledger", () => {
  assert.match(migration, /session_user\s*=\s*'eazinvoice_provisioner'/i);
  assert.match(migration, /current_user\s*=\s*'eazinvoice_bootstrap_owner'/i);
  assert.match(migration, /app\.bootstrap_function/i);
  assert.match(migration, /INSERT INTO public\.eazinvoice_migrations/i);
  assert.match(migration, /050_capability_bound_rls_remediation_candidate/);
  assert.match(migration, /COMMIT;/i);
});

test("candidate removes separately named permissive legacy policies", () => {
  assert.match(migration, /DROP POLICY IF EXISTS eazinvoice_business_bootstrap/i);
  assert.match(migration, /DROP POLICY IF EXISTS eazinvoice_ledger_bootstrap/i);
  assert.match(migration, /DROP POLICY IF EXISTS eazinvoice_audit_bootstrap/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.eazinvoice_bootstrap_context_valid_for_business\(text\) TO eazinvoice_tenant_runtime/i);
});
