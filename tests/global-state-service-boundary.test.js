import test from "node:test";
import assert from "node:assert/strict";
import { createGlobalStateService } from "../apps/api/src/global-state-service.js";
import { createPostgresPersistenceAdapter } from "../apps/api/src/postgres-persistence-adapter.js";

function poolDouble() {
  return { query: async () => ({ rows: [] }), connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) };
}

test("global state service requires explicit authorization", () => {
  assert.throws(() => createGlobalStateService({ pool: poolDouble() }), /authorization/i);
  assert.throws(() => createGlobalStateService({ pool: poolDouble(), authorization: "tenant-runtime" }), /authorization/i);
});

test("global state service owns an explicit pool", () => {
  const pool = poolDouble();
  assert.throws(() => createGlobalStateService({ pool, authorization: "eazinvoice-global-state-service" }), /dedicated PostgreSQL service role/i);
  const service = createGlobalStateService({ pool, role: "eazinvoice_global_state_service", authorization: "eazinvoice-global-state-service" });
  assert.equal(service.pool, pool);
  assert.equal(typeof service.load, "function");
  assert.equal(typeof service.mutate, "function");
});

test("postgres persistence refuses implicit global-state access", async () => {
  await assert.rejects(() => createPostgresPersistenceAdapter(), /explicit global-state service/i);
});
