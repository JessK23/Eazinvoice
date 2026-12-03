import assert from "node:assert/strict";
import test from "node:test";
import { withPostgresTransaction } from "../apps/api/src/postgres.js";

function poolDouble({ failOn = null } = {}) {
  const calls = [];
  let connectionCount = 0;
  const pool = {
    calls,
    async connect() {
      const connectionId = ++connectionCount;
      return {
        async query(sql, values) {
          const text = String(sql);
          calls.push({ connectionId, text, values });
          if (failOn === text) throw new Error(`synthetic ${text} failure`);
          return { rows: [] };
        },
        release() { calls.push({ connectionId, text: "RELEASE" }); },
      };
    },
  };
  return pool;
}

test("authorized context is established before tenant SQL and remains transaction-local", async () => {
  const pool = poolDouble();
  await withPostgresTransaction((client) => client.query("SELECT tenant_operation"), {
    pool, businessId: "company-a", actorUserId: "user-a", capability: "cap-a",
  });
  const texts = pool.calls.map((entry) => entry.text);
  assert.deepEqual(texts, [
    "BEGIN",
    "select set_config('app.business_id', $1, true)",
    "select set_config('app.actor_user_id', $1, true)",
    "select set_config('app.authz_capability', $1, true)",
    "SELECT tenant_operation",
    "COMMIT",
    "RELEASE",
  ]);
});

test("failed context initialization rolls back and releases the client", async () => {
  const pool = poolDouble({ failOn: "select set_config('app.authz_capability', $1, true)" });
  await assert.rejects(() => withPostgresTransaction(() => {}, {
    pool, businessId: "company-a", actorUserId: "user-a", capability: "cap-a",
  }), /synthetic select set_config/);
  assert.deepEqual(pool.calls.map((entry) => entry.text), [
    "BEGIN",
    "select set_config('app.business_id', $1, true)",
    "select set_config('app.actor_user_id', $1, true)",
    "select set_config('app.authz_capability', $1, true)",
    "ROLLBACK",
    "RELEASE",
  ]);
});

test("BEGIN failure does not run tenant SQL and still releases the client", async () => {
  const pool = poolDouble({ failOn: "BEGIN" });
  await assert.rejects(() => withPostgresTransaction(() => {}, { pool, businessId: "company-a", actorUserId: "user-a", capability: "cap-a" }), /synthetic BEGIN/);
  assert.deepEqual(pool.calls.map((entry) => entry.text), ["BEGIN", "RELEASE"]);
});

test("Company A and Company B use fresh transaction-local context on sequential reuse", async () => {
  const pool = poolDouble();
  await withPostgresTransaction((client) => client.query("SELECT tenant_operation"), { pool, businessId: "company-a", actorUserId: "user-a", capability: "cap-a" });
  await withPostgresTransaction((client) => client.query("SELECT tenant_operation"), { pool, businessId: "company-b", actorUserId: "user-b", capability: "cap-b" });
  const contexts = pool.calls.filter((entry) => entry.text.includes("set_config('app.business_id"));
  assert.deepEqual(contexts.map((entry) => entry.values[0]), ["company-a", "company-b"]);
  assert.equal(pool.calls.filter((entry) => entry.text === "SELECT tenant_operation").length, 2);
});

test("RLS bypass remains rejected", async () => {
  const pool = poolDouble();
  await assert.rejects(() => withPostgresTransaction(() => {}, { pool, rlsBypass: true }), /RLS bypass/);
  assert.equal(pool.calls.length, 0);
});
