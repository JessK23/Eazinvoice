import test from "node:test";
import assert from "node:assert/strict";
import { validateAcceptanceDatabaseConfiguration } from "../apps/api/src/acceptance-database-config.js";

const base = {
  appUrl: "postgresql://eazinvoice_tenant_runtime:app-pass@127.0.0.1:55432/eazinvoice_test",
  sessionUrl: "postgresql://eazinvoice_session_lifecycle:session-pass@127.0.0.1:55432/eazinvoice_test",
  expectedPort: 55432,
  expectedDatabase: "eazinvoice_test",
  appRole: "eazinvoice_tenant_runtime",
  sessionRole: "eazinvoice_session_lifecycle",
};

test("acceptance database configuration accepts distinct roles on the same verified instance", () => {
  assert.deepEqual(validateAcceptanceDatabaseConfiguration(base), {
    appPort: "55432", sessionPort: "55432", database: "eazinvoice_test",
    appRole: "eazinvoice_tenant_runtime", sessionRole: "eazinvoice_session_lifecycle",
  });
});

for (const [name, change] of [
  ["rejects external host", { appUrl: base.appUrl.replace("127.0.0.1", "db.example.test") }],
  ["rejects localhost", { sessionUrl: base.sessionUrl.replace("127.0.0.1", "localhost") }],
  ["rejects mismatched port", { appUrl: base.appUrl.replace("55432", "55433") }],
  ["rejects mismatched database", { sessionUrl: base.sessionUrl.replace("eazinvoice_test", "other_db") }],
  ["rejects shared roles", { sessionRole: "eazinvoice_tenant_runtime" }],
  ["rejects query parameters", { appUrl: `${base.appUrl}?sslmode=require` }],
]) {
  test(name, () => assert.throws(() => validateAcceptanceDatabaseConfiguration({ ...base, ...change })));
}
