import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresSubscriptionRepository } from "../apps/api/src/postgres-subscription-repository.js";

function fakeTransaction(handler) {
  const queries = [];
  const client = {
    async query(sql, values = []) {
      queries.push({ sql, values });
      if (/select \* from eazinvoice_subscriptions/i.test(sql)) return { rows: [] };
      if (/insert into eazinvoice_subscriptions/i.test(sql)) {
        return { rows: [{
          id: values[0], user_id: values[1], plan: values[2], status: "active", amount: values[3],
          monthly_amount: values[4], annual_amount: values[5], billing_cycle: values[6], gateway: "razorpay",
          gateway_order_id: values[7], gateway_payment_id: values[8], record: JSON.parse(values[10]),
          created_at: "2026-11-01T00:00:00.000Z", updated_at: "2026-11-01T00:00:00.000Z",
        }] };
      }
      return { rows: [] };
    },
  };
  return { run: (callback) => handler(callback(client)), queries };
}

test("verified Razorpay activation is parameterized and idempotency-aware", async () => {
  const state = fakeTransaction(async (work) => work);
  const repository = createPostgresSubscriptionRepository({ transaction: (callback) => callback({
    async query(sql, values = []) {
      state.queries.push({ sql, values });
      if (/select \* from eazinvoice_subscriptions/i.test(sql)) return { rows: [] };
      return { rows: [{ id: values[0], user_id: values[1], plan: values[2], status: "active", amount: values[3], monthly_amount: values[4], annual_amount: values[5], billing_cycle: values[6], gateway: "razorpay", gateway_order_id: values[7], gateway_payment_id: values[8], record: JSON.parse(values[10]), created_at: new Date(), updated_at: new Date() }] };
    },
  }) });
  const result = await repository.applyVerifiedPayment({
    provider: "razorpay", verifiedPayment: true, userId: "user-a", plan: "standard",
    amount: 100, gatewayOrderId: "order-a", gatewayPaymentId: "pay-a",
  });
  assert.equal(result.subscription.userId, "user-a");
  assert.equal(result.subscription.gatewayPaymentId, "pay-a");
  assert.equal(state.queries.filter((query) => /insert into/i.test(query.sql)).length, 1);
});

test("unverified provider input cannot mutate subscriptions", async () => {
  let called = false;
  const repository = createPostgresSubscriptionRepository({ transaction: async () => { called = true; } });
  await assert.rejects(() => repository.applyVerifiedPayment({ provider: "razorpay", userId: "user-a" }), /Verified provider payment/);
  assert.equal(called, false);
});

test("provider identity requires both order and payment references", async () => {
  const repository = createPostgresSubscriptionRepository({ transaction: async () => { throw new Error("must not run"); } });
  await assert.rejects(() => repository.applyVerifiedPayment({ provider: "razorpay", verifiedPayment: true, userId: "user-a", gatewayOrderId: "order-a" }), /immutable subscription identity/);
});
