import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresSubscriptionRepository } from "../apps/api/src/postgres-subscription-repository.js";
import { createPostgresProviderEventRepository } from "../apps/api/src/postgres-provider-event-repository.js";

function transactionWith(rows, updateRows = rows) {
  const calls = [];
  return { calls, transaction: async (callback) => callback({
    async query(sql, values) {
      calls.push({ sql, values });
      if (/select \*/i.test(sql)) return { rows };
      return { rows: updateRows, rowCount: updateRows.length };
    },
  }) };
}

test("expiry fails closed until historical reconciliation is ready", async () => {
  const tx = transactionWith([]);
  const repo = createPostgresSubscriptionRepository(tx);
  await assert.rejects(() => repo.expireOne("sub-1"), /reconciliation is not ready/);
  assert.equal(tx.calls.length, 0);
});

test("due active subscription is expired with a locked, conditional update", async () => {
  const row = { id: "sub-1", user_id: "user-1", status: "active", plan: "standard", expires_at: "2026-10-01T00:00:00.000Z", record: {} };
  const tx = transactionWith([row], [{ ...row, status: "expired" }]);
  const result = await createPostgresSubscriptionRepository(tx).expireOne("sub-1", "2026-11-01T00:00:00.000Z", { reconciliationReady: true });
  assert.equal(result.changed, true);
  assert.match(tx.calls[0].sql, /for update/i);
  assert.match(tx.calls[1].sql, /status in/i);
});

test("provider event identity is durably idempotent", async () => {
  const calls = [];
  const tx = { transaction: async (callback) => callback({
    async query(sql, values) {
      calls.push({ sql, values });
      return /on conflict/i.test(sql) ? { rows: [] } : { rows: [{ id: "event-1", provider: "razorpay", provider_event_id: "evt-1" }] };
    },
  }), calls };
  const result = await createPostgresProviderEventRepository(tx).recordVerifiedEvent({ provider: "razorpay", providerEventId: "evt-1", eventType: "payment.captured" });
  assert.equal(result.duplicate, true);
  assert.match(calls[0].sql, /on conflict/i);
  assert.match(calls[0].sql, /provider_event_id/i);
});

test("provider event without identity is rejected before mutation", async () => {
  let called = false;
  const repo = createPostgresProviderEventRepository({ transaction: async () => { called = true; } });
  await assert.rejects(() => repo.recordVerifiedEvent({ provider: "razorpay" }), /identity is required/);
  assert.equal(called, false);
});
