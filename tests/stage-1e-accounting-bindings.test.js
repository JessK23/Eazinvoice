import assert from "node:assert/strict";
import test from "node:test";
import { createStage1eBindings } from "../scripts/stage-1e-accounting-bindings.mjs";

const required = { execFile: async () => ({}), createServerAsync: async () => ({}), authenticate: async () => ({}), cleanup: async () => ({ verified: true }), cleanupAccounting: async () => ({ verified: true }), createPostgresPool: async () => ({}), createQuery: async () => async () => ({}), createSessionAdapter: async () => ({}), createCompanyDataPlane: async () => ({}), setupConnection: () => "", buildScenarios: () => ({}), requestAccounting: async () => ({ status: 200, payload: {} }), assertionQuery: async () => async () => ({ rows: [{ count: 0, debit: 0, credit: 0 }] }), requestConcurrency: async () => ({ status: 200 }), createAccountingFixtures: async () => ({}), verifyAccountingRoles: async () => ({ roles: [] }) };

test("Stage 1E binds existing PostgreSQL lifecycle and requires concrete accounting handlers", async () => {
  const bindings = createStage1eBindings(required);
  for (const name of ["provision", "roles", "migrate", "fixture", "startServer", "httpAccounting", "postgresAssertions", "concurrencyRollback", "cleanup"]) assert.equal(typeof bindings[name], "function");
  assert.equal((await bindings.preflight({ plan: {} })).physicalDatabasePerCompany, false);
});
