import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const serverSource = fs.readFileSync(new URL("../apps/api/src/server.js", import.meta.url), "utf8");

test("secure startup requires an explicit startup-read pool", () => {
  assert.match(serverSource, /Secure PostgreSQL startup requires an explicitly injected startupReadPool/);
  assert.match(serverSource, /validatePostgresConnection\(\{ pool: options\.startupReadPool \}\)/);
  assert.match(serverSource, /validatePostgresSchema\(undefined, \{ pool: options\.startupReadPool \}\)/);
});

test("tenant persistence construction is gated by the explicit tenant runtime pool", () => {
  assert.match(serverSource, /options\.tenantRuntimePool && process\.env\.EAZINVOICE_PROVISIONING_DATABASE_URL/);
  assert.match(serverSource, /createKycPersistenceService\(\{ pool: options\.tenantRuntimePool \}\)/);
  assert.match(serverSource, /const restrictedAccountingPool = options\.tenantRuntimePool \|\| null/);
  assert.doesNotMatch(serverSource, /const restrictedAccountingPool = options\.postgresPool/);
});

test("runtime schedulers are not started without tenant runtime dependencies", () => {
  assert.match(serverSource, /if \(options\.tenantRuntimePool \|\| options\.companyDataPlane\)/);
});

test("tenant synchronization and accounting availability are closed without tenant runtime", () => {
  assert.match(serverSource, /Boolean\(options\.tenantRuntimePool\) && \(isCoreTableSyncEnabled\(options\)/);
  assert.match(serverSource, /if \(!options\.tenantRuntimePool\) \{/);
});
