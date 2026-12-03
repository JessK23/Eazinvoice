import test from "node:test";
import assert from "node:assert/strict";
import { clearExplicitPostgresPool, getPostgresPool, setExplicitPostgresPool } from "../apps/api/src/postgres.js";

function pool() { return { query: async () => ({ rows: [] }), connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) }; }

test("explicit pool override is used and can be cleared", () => {
  const injected = pool();
  setExplicitPostgresPool(injected);
  assert.equal(getPostgresPool(), injected);
  clearExplicitPostgresPool(injected);
});

test("explicit pool validation rejects incomplete dependencies", () => {
  assert.throws(() => setExplicitPostgresPool({ query() {} }), /query\(\).*connect/);
});
