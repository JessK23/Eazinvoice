import test from "node:test";
import assert from "node:assert/strict";
import { createConcreteKycRuntimeBinding, validateConcreteKycRuntimeDependencies } from "../scripts/lib/kyc-concrete-runtime-binding.mjs";

test("concrete runtime binding requires all three dependencies", () => {
  assert.throws(() => validateConcreteKycRuntimeDependencies({}), /PostgreSQL fixture/);
  assert.throws(() => validateConcreteKycRuntimeDependencies({ postgresFixture: async () => ({}) }), /authenticated session/);
  assert.throws(() => validateConcreteKycRuntimeDependencies({ postgresFixture: async () => ({}), sessionFactory: async () => ({}) }), /scenario endpoint/);
});

test("concrete runtime binding passes explicit target through server and session setup", async () => {
  let cleaned = false;
  const server = { once() {}, listen(_p, _h, cb) { cb(); }, address() { return { port: 43112 }; }, close() { return Promise.resolve(); } };
  const binding = await createConcreteKycRuntimeBinding({
    createServerAsync: async (options) => { assert.equal(options.environment, "test"); assert.equal(options.postgresTarget.database, "isolated"); return server; },
    postgresFixture: async () => ({ connection: { database: "isolated" }, cleanup: async () => { cleaned = true; } }),
    sessionFactory: async () => ({ request: async () => ({ status: 403 }) }),
    scenarioBuilder: async () => ({}),
  });
  assert.equal(typeof binding.setup, "function");
  await binding.cleanup(); assert.equal(cleaned, true);
});

test("binding cleans the PostgreSQL fixture when server setup fails", async () => {
  let cleaned = false;
  await assert.rejects(() => createConcreteKycRuntimeBinding({ createServerAsync: async () => { throw new Error("server setup failed"); }, postgresFixture: async () => ({ connection: {}, cleanup: async () => { cleaned = true; } }), sessionFactory: async () => ({}), scenarioBuilder: async () => ({}) }), /server setup failed/);
  assert.equal(cleaned, true);
});
