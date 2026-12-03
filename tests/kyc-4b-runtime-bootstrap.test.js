import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDependencies, withKyc4bAcceptanceEnvironment } from "../scripts/kyc-4b-runtime-bootstrap.mjs";

test("R25 bootstrap exposes target-derived runtime factories", async () => {
  const deps = await createDependencies();
  for (const key of ["createQuery", "createPostgresPool", "createGlobalStatePool", "createGlobalStateService", "createSessionAdapter", "setupConnection", "createServerAsync", "authenticate", "cleanup"]) assert.equal(typeof deps[key], "function", key);
  const target = { owned: true, port: 55432, database: "eazinvoice_kyc_4b_test", setupUser: "postgres", setupPassword: "redacted", globalStateUser: "eazinvoice_global_state_service", globalStatePassword: "redacted", runtimeUser: "eazinvoice_tenant_runtime", runtimePassword: "redacted" };
  assert.match(deps.setupConnection(target), /127\.0\.0\.1:55432\/eazinvoice_kyc_4b_test/);
});

test("acceptance environment removes ambient database variables and restores the parent environment", async () => {
  process.env.DATABASE_URL = "postgres://protected.example/eazinvoice";
  process.env.EAZINVOICE_SESSION_DATABASE_URL = "postgres://protected.example/session";
  await withKyc4bAcceptanceEnvironment(async () => {
    assert.equal(process.env.DATABASE_URL, undefined);
    assert.equal(process.env.EAZINVOICE_SESSION_DATABASE_URL, undefined);
  });
  assert.equal(process.env.DATABASE_URL, "postgres://protected.example/eazinvoice");
  assert.equal(process.env.EAZINVOICE_SESSION_DATABASE_URL, "postgres://protected.example/session");
  delete process.env.DATABASE_URL;
  delete process.env.EAZINVOICE_SESSION_DATABASE_URL;
});

test("managed pool shutdown marks closure before ending the pool", async () => {
  const source = readFileSync(new URL("../scripts/kyc-4b-runtime-bootstrap.mjs", import.meta.url), "utf8");
  assert.match(source, /if \(closed\) return;/);
  assert.match(source, /closed = true;\s*await pool\.end\(\)/);
});
