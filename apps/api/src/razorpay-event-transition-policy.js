const SUPPORTED = new Set(["payment.authorized", "payment.captured", "payment.failed", "refund.created", "refund.processed", "refund.failed"]);

export function classifyRazorpaySubscriptionEvent(input = {}) {
  const eventType = String(input.eventType || "").trim().toLowerCase();
  if (!SUPPORTED.has(eventType)) return { action: "pending", reason: "unsupported-event", mutateSubscription: false };
  if (!input.providerEventId || !input.providerPaymentId) return { action: "pending", reason: "missing-provider-identity", mutateSubscription: false };
  if (eventType === "payment.captured") {
    if (input.paymentStatus !== "captured" || input.amountValid !== true || input.currencyValid !== true) return { action: "pending", reason: "insufficient-payment-evidence", mutateSubscription: false };
    return { action: "activate-or-renew", mutateSubscription: true };
  }
  if (eventType === "payment.authorized") return { action: "recorded", reason: "capture-required", mutateSubscription: false };
  if (eventType === "payment.failed") return { action: "recorded", reason: "no-approved-entitlement-revocation", mutateSubscription: false };
  if (eventType === "refund.failed") return { action: "recorded", reason: "refund-not-completed", mutateSubscription: false };
  return { action: "pending", reason: "refund-requires-reconciliation", mutateSubscription: false };
}

export function isStaleSubscriptionEvent(input = {}) {
  if (input.currentPaymentId && input.providerPaymentId && input.currentPaymentId !== input.providerPaymentId) return true;
  if (input.currentRenewalSequence !== undefined && input.eventRenewalSequence !== undefined) return Number(input.eventRenewalSequence) < Number(input.currentRenewalSequence);
  return false;
}
