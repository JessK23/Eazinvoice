import test from "node:test";
import assert from "node:assert/strict";
import { provisionKyc4bFixture } from "../scripts/lib/kyc-4b-fixture-provisioner.mjs";

test("fixture provisioner requires isolated admin/runtime/session dependencies", async () => {
  await assert.rejects(() => provisionKyc4bFixture({}), /admin query/);
  await assert.rejects(() => provisionKyc4bFixture({ adminQuery: async () => {} }), /runtime connection/);
  const previous = process.env.NODE_ENV; process.env.NODE_ENV = "production";
  try { await assert.rejects(() => provisionKyc4bFixture({ adminQuery: async () => {}, runtimeConnection: {}, createAuthenticatedSession: async () => ({}) }), /test-only/); }
  finally { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; }
});

test("fixture provisioner creates eight KYC cases and preserves cleanup", async () => {
  const queries = [];
  const fixture = await provisionKyc4bFixture({ adminQuery: async (sql, values) => { queries.push({ sql, values }); }, runtimeConnection: {}, createAuthenticatedSession: async () => ({ token: "synthetic", request: async () => ({ status: 201 }) }) });
  assert.equal(fixture.scenarios["automated-provider-verified-allowed"].caseId, "kyc4b-automated-provider-verified-allowed");
  assert.equal(queries.filter((entry) => entry.sql.startsWith("INSERT INTO kyc_verification_cases")).length, 8);
  await fixture.cleanup();
  assert.ok(queries.some((entry) => entry.sql.startsWith("DELETE FROM kyc_verification_cases")));
});
