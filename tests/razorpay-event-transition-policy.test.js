import test from "node:test";
import assert from "node:assert/strict";
import { classifyRazorpaySubscriptionEvent, isStaleSubscriptionEvent } from "../apps/api/src/razorpay-event-transition-policy.js";

test("captured payment mutates only with complete verified evidence", () => {
  assert.deepEqual(classifyRazorpaySubscriptionEvent({ eventType: "payment.captured", providerEventId: "evt", providerPaymentId: "pay", paymentStatus: "captured", amountValid: true, currencyValid: true }), { action: "activate-or-renew", mutateSubscription: true });
  assert.equal(classifyRazorpaySubscriptionEvent({ eventType: "payment.captured", providerEventId: "evt", providerPaymentId: "pay", paymentStatus: "captured" }).mutateSubscription, false);
});

test("failed and refund events never invent entitlement changes", () => {
  for (const eventType of ["payment.failed", "refund.created", "refund.processed", "refund.failed"]) {
    assert.equal(classifyRazorpaySubscriptionEvent({ eventType, providerEventId: "evt", providerPaymentId: "pay" }).mutateSubscription, false);
  }
});

test("unsupported or incomplete events are pending", () => {
  assert.equal(classifyRazorpaySubscriptionEvent({ eventType: "subscription.cancelled" }).action, "pending");
  assert.equal(classifyRazorpaySubscriptionEvent({ eventType: "payment.captured", providerEventId: "evt" }).reason, "missing-provider-identity");
});

test("stale payment and renewal events are rejected", () => {
  assert.equal(isStaleSubscriptionEvent({ currentPaymentId: "new", providerPaymentId: "old" }), true);
  assert.equal(isStaleSubscriptionEvent({ currentRenewalSequence: 3, eventRenewalSequence: 2 }), true);
  assert.equal(isStaleSubscriptionEvent({ currentRenewalSequence: 2, eventRenewalSequence: 3 }), false);
});
