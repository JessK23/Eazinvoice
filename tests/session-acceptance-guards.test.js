import test from "node:test";
import assert from "node:assert/strict";
import { hashSessionToken } from "../apps/api/src/session-store.js";
import { expireVerifiedSession } from "../apps/api/src/session-acceptance-guards.js";

function harness({ rows = [{ user_id: "user-a", created_at: new Date("2026-01-01T00:00:00Z"), revoked_at: null }], updated = 1, marker = "run-a", markerRows = 1 } = {}) {
  const calls = [];
  return {
    calls,
    query: async (text, values) => {
      calls.push({ text, values });
      if (text.startsWith("select marker")) return { rowCount: markerRows, rows: markerRows ? [{ marker }] : [] };
      if (text.startsWith("select user_id")) return { rowCount: rows.length, rows };
      return { rowCount: updated, rows: [{ session_id_hash: hashSessionToken("token-a") }] };
    },
    begin: async () => calls.push({ text: "BEGIN" }),
    commit: async () => calls.push({ text: "COMMIT" }),
    rollback: async () => calls.push({ text: "ROLLBACK" }),
  };
}

test("expiry updates exactly one verified active session", async () => {
  const h = harness();
  await expireVerifiedSession(h, { marker: "run-a", token: "token-a", expectedUserId: "user-a", expiresAt: new Date("2026-01-01T00:00:01Z") });
  assert.ok(h.calls.some((call) => call.text === "COMMIT"));
});

for (const [name, options] of [
  ["invalid marker", { marker: "wrong" }],
  ["missing marker", { markerRows: 0 }],
  ["zero matching rows", { rows: [] }],
  ["multiple matching rows", { rows: [{ user_id: "user-a", created_at: new Date("2026-01-01"), revoked_at: null }, { user_id: "user-a", created_at: new Date("2026-01-01"), revoked_at: null }] }],
  ["unexpected user", { rows: [{ user_id: "user-b", created_at: new Date("2026-01-01"), revoked_at: null }] }],
  ["revoked session", { rows: [{ user_id: "user-a", created_at: new Date("2026-01-01"), revoked_at: new Date("2026-01-01T00:00:01Z") }] }],
]) {
  test(`expiry rejects ${name} without commit`, async () => {
    const h = harness(options);
    await assert.rejects(() => expireVerifiedSession(h, { marker: "run-a", token: "token-a", expectedUserId: "user-a", expiresAt: new Date("2026-01-01T00:00:01Z") }));
    assert.ok(h.calls.some((call) => call.text === "ROLLBACK"));
    assert.ok(!h.calls.some((call) => call.text === "COMMIT"));
  });
}
