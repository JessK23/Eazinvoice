import assert from "node:assert/strict";
import test from "node:test";
import { assertSqlState, createBarrier, createDisposableSecurityConfig, redactSensitive } from "../scripts/postgres-security-harness.mjs";

test("security harness rejects missing and unsafe configuration", () => {
  assert.throws(() => createDisposableSecurityConfig(), /Missing disposable/);
  assert.throws(() => createDisposableSecurityConfig({ database: { url: "x", name: "production", disposable: true }, broker: { url: "x", role: "eazinvoice_tenant_broker", databaseName: "production" }, runtime: { url: "x", role: "eazinvoice_tenant_runtime", databaseName: "production" } }), /not positively identified/);
});

test("security harness requires explicit broker and runtime identities", () => {
  const base = { database: { url: "postgresql://x", name: "eazinvoice_test", disposable: true }, broker: { url: "postgresql://x", role: "eazinvoice_tenant_broker", databaseName: "eazinvoice_test" }, runtime: { url: "postgresql://x", role: "eazinvoice_tenant_runtime", databaseName: "eazinvoice_test" } };
  assert.equal(createDisposableSecurityConfig(base).runtime.role, "eazinvoice_tenant_runtime");
  assert.throws(() => createDisposableSecurityConfig({ ...base, runtime: { ...base.runtime, role: "postgres" } }), /Unexpected runtime role/);
});

test("redaction removes capability, credential and URL values", () => {
  const secret = "capability=sentinel-token password=sentinel-password postgresql://user:secret@host/db";
  const safe = redactSensitive(secret);
  assert.doesNotMatch(safe, /sentinel-token|sentinel-password|user:secret/);
  assert.match(safe, /redacted/);
});

test("barrier synchronizes independent participants", async () => {
  const barrier = createBarrier(2, 1000); let count = 0;
  await Promise.all([barrier().then(() => { count += 1; }), barrier().then(() => { count += 1; })]);
  assert.equal(count, 2);
});

test("SQLSTATE assertion distinguishes database failures", async () => {
  assert.equal(await assertSqlState("missing parent", "23503", async () => { const error = new Error("foreign key"); error.code = "23503"; throw error; }), "23503");
  await assert.rejects(() => assertSqlState("unexpected success", "23503", async () => {}), /expected SQLSTATE 23503/);
  await assert.rejects(() => assertSqlState("wrong state", "23503", async () => { const error = new Error("permission"); error.code = "42501"; throw error; }), /expected 23503, received 42501/);
});
