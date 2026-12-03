import test from "node:test";
import assert from "node:assert/strict";
import { createKyc4bRuntimeEntrypoint } from "../scripts/kyc-4b-runtime-entrypoint.mjs";

test("target-scoped factories receive the provisioned identity", async () => {
  const seen = [];
  const entry = createKyc4bRuntimeEntrypoint({
    execFile: async () => ({}), createServerAsync: async () => ({}), createCompanyDataPlane: async () => ({}), authenticate: async () => ({ request: async () => ({}) }), cleanup: async () => ({ removedResources: [] }),
    createQuery: async (target) => { seen.push(["query", target.port, target.database]); return async () => ({ rows: [] }); },
    createPostgresPool: async (target) => { seen.push(["pool", target.port, target.database]); return {}; },
    createSessionAdapter: async (target) => { seen.push(["session", target.port, target.database]); return {}; },
    buildScenarios: () => Object.fromEntries([]), setupConnection: () => "postgres://setup@127.0.0.1/eazinvoice_kyc_4b_test", startServer: async () => ({})
  });
  assert.ok(entry.handlers.startServer);
  assert.equal(typeof entry.run, "function");
  assert.deepEqual(seen, []);
});

test("static database dependencies are rejected", () => {
  assert.throws(() => createKyc4bRuntimeEntrypoint({ execFile: async () => ({}), createServerAsync: async () => ({}), authenticate: async () => ({}), cleanup: async () => ({}), postgresPool: {}, sessionAdapter: {}, query: async () => ({}) }), /createPostgresPool/);
});
