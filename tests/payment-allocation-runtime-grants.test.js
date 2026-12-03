import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const migration = fs.readFileSync(
  new URL("../database/migrations/041_payment_allocations_runtime_grants.sql", import.meta.url),
  "utf8",
);

test("allocation runtime grant is forward-only and least privilege", () => {
  assert.match(migration, /GRANT\s+SELECT\s*,\s*INSERT[\s\S]*eazinvoice_tenant_runtime/i);
  assert.match(migration, /REVOKE\s+UPDATE\s*,\s*DELETE\s*,\s*TRUNCATE[\s\S]*eazinvoice_tenant_runtime/i);
  assert.match(migration, /041_payment_allocations_runtime_grants/);
  assert.doesNotMatch(migration, /BYPASSRLS|SUPERUSER|OWNER\s+TO/i);
});
