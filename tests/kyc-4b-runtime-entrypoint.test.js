import test from "node:test";
import assert from "node:assert/strict";
import { createKyc4bRuntimeEntrypoint } from "../scripts/kyc-4b-runtime-entrypoint.mjs";

const base = { execFile: async () => ({}), createQuery: async () => (async () => ({ rows: [] })), createPostgresPool: async () => ({}), createSessionAdapter: async () => ({}), createCompanyDataPlane: async () => ({}), createServerAsync: async () => ({}), authenticate: async () => ({}), cleanup: async () => ({ removedResources: [] }), setupConnection: () => "postgres://setup@127.0.0.1/eazinvoice_kyc_4b_test", buildScenarios: () => ({}), startServer: async () => ({}) };

test("R24 composition imports and exposes all eight concrete handlers", () => {
  const entrypoint = createKyc4bRuntimeEntrypoint(base);
  assert.deepEqual(Object.keys(entrypoint.handlers).sort(), ["assertPostgres", "authenticate", "cleanup", "executeCases", "fixture", "migrate", "provision", "startServer"].sort());
  assert.equal(typeof entrypoint.run, "function");
});

test("R24 composition rejects missing explicit dependencies", () => {
  assert.throws(() => createKyc4bRuntimeEntrypoint({}), /requires execFile/);
});
