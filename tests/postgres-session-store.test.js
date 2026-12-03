import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresSessionAdapter, createSessionStore, hashSessionToken } from "../apps/api/src/session-store.js";

test("PostgreSQL session adapter hashes tokens and persists authoritative operations", async () => {
  const calls = [];
  const rows = new Map();
  const query = async (text, values) => {
    calls.push({ text, values });
    if (text.startsWith("insert")) rows.set(values[0].toString("hex"), { id: values[1] });
    if (text.startsWith("select")) return { rows: rows.has(values[0].toString("hex")) ? [rows.get(values[0].toString("hex"))] : [] };
    return { rows: [] };
  };
  const adapter = createPostgresSessionAdapter({ query, ttlMs: 60_000 });
  await adapter.create({ token: "session-token", user: { id: "user-a" } });
  assert.deepEqual(await adapter.get({ token: "session-token" }), { id: "user-a" });
  await adapter.revoke({ token: "session-token" });
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0].values[0], hashSessionToken("session-token"));
  assert.match(calls[2].text, /revoked_at/);
});

test("session store uses PostgreSQL adapter when configured and does not write JSON", async () => {
  const calls = [];
  const adapter = {
    create: async (input) => calls.push(["create", input]),
    get: async (input) => { calls.push(["get", input]); return { id: "user-a" }; },
    revoke: async (input) => calls.push(["revoke", input]),
  };
  const store = createSessionStore({ adapter });
  const token = await store.create({ id: "user-a" });
  assert.match(token, /^sess_/);
  assert.deepEqual(await store.get(token), { id: "user-a" });
  await store.revoke(token);
  assert.deepEqual(calls.map(([name]) => name), ["create", "get", "revoke"]);
});

test("expired and unknown authoritative sessions are rejected", async () => {
  const adapter = createPostgresSessionAdapter({
    query: async (text) => {
      assert.match(text, /expires_at > now\(\)/);
      return { rows: [] };
    },
  });
  assert.equal(await adapter.get({ token: "expired-or-unknown" }), null);
});

test("PostgreSQL session failures do not fall back to JSON", async () => {
  const adapter = createPostgresSessionAdapter({
    query: async () => { throw new Error("database unavailable"); },
  });
  const store = createSessionStore({ adapter });
  await assert.rejects(() => store.get("session-token"), /database unavailable/);
  await assert.rejects(() => store.create({ id: "user-a" }), /database unavailable/);
});

test("concurrent revocation remains idempotent at the adapter boundary", async () => {
  const statements = [];
  const adapter = createPostgresSessionAdapter({
    query: async (text, values) => { statements.push({ text, values }); return { rows: [] }; },
  });
  await Promise.all([
    adapter.revoke({ token: "same-session" }),
    adapter.revoke({ token: "same-session" }),
  ]);
  assert.equal(statements.length, 2);
  assert.ok(statements.every(({ text }) => /coalesce\(revoked_at, now\(\)\)/.test(text)));
});

test("authoritative expiry changes exactly one active session", async () => {
  const calls = [];
  const adapter = createPostgresSessionAdapter({
    query: async (text, values) => {
      calls.push({ text, values });
      return { rowCount: 1, rows: [{ session_id_hash: hashSessionToken("expiry-token") }] };
    },
  });
  await adapter.expire({ token: "expiry-token", at: new Date("2026-01-01T00:00:00.000Z") });
  assert.match(calls[0].text, /expires_at=\$2/);
  assert.deepEqual(calls[0].values[0], hashSessionToken("expiry-token"));
});

test("authoritative expiry fails when it does not affect exactly one active session", async () => {
  const adapter = createPostgresSessionAdapter({
    query: async () => ({ rowCount: 0, rows: [] }),
  });
  await assert.rejects(() => adapter.expire({ token: "missing-expiry-token" }), /Exactly one active/);
});

