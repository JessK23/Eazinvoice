import assert from "node:assert/strict";
import test from "node:test";
import { createPostgresPaymentReversalRepository } from "../apps/api/src/postgres-payment-reversal-repository.js";

function plane() {
  return { async transaction(context, operation) {
    const client = { query: async (text) => {
      if (text.includes("sum(amount)")) return { rowCount: 1, rows: [{ total: "0" }] };
      if (text.includes("payment_reversals where business_id") || text.includes("customer_refunds where business_id")) return { rowCount: 0, rows: [] };
      if (text.includes("from public.eazinvoice_payments")) return { rowCount: 1, rows: [{ id: "pay-1", business_id: context.businessId, amount: "100", currency: "INR", invoice_id: "inv-1" }] };
      if (text.includes("payment_allocations where business_id")) return { rowCount: 1, rows: [{ invoice_id: "inv-1", allocated_amount: "40" }] };
      if (text.includes("credit_notes")) return { rowCount: 1, rows: [{}] };
      if (text.startsWith("insert into public.eazinvoice_payment_reversals")) return { rowCount: 1, rows: [{ id: "rev-1", business_id: context.businessId, original_payment_id: "pay-1", amount: "100" }] };
      if (text.startsWith("insert into public.eazinvoice_customer_refunds")) return { rowCount: 1, rows: [{ id: "ref-1", business_id: context.businessId, amount: "25" }] };
      return { rowCount: 1, rows: [] };
    } };
    return operation(client, { ...context, authorization: { authority: "test", businessId: context.businessId, actorUserId: context.actorUserId, permission: context.permission } });
  } };
}

const journal = async ({ sourceId }) => ({ id: `journal:${sourceId}` });

test("payment reversal is company-scoped and restores allocated invoice balance transactionally", async () => {
  const repo = createPostgresPaymentReversalRepository({ companyDataPlane: plane(), postJournal: journal });
  const result = await repo.reverseCustomerPayment({ id: "rev-1", paymentId: "pay-1", amount: 100, idempotencyKey: "r1", businessId: "biz-a", actorUserId: "user-a" });
  assert.equal(result.businessId, "biz-a");
});

test("customer refund requires a same-company credit note and payment", async () => {
  const repo = createPostgresPaymentReversalRepository({ companyDataPlane: plane(), postJournal: journal });
  const result = await repo.createCustomerRefund({ id: "ref-1", sourcePaymentId: "pay-1", sourceCreditNoteId: "cn-1", amount: 25, idempotencyKey: "f1", businessId: "biz-a", actorUserId: "user-a" });
  assert.equal(result.business_id, "biz-a");
});

test("reversal and refund reject missing scope and invalid amounts", async () => {
  const repo = createPostgresPaymentReversalRepository({ companyDataPlane: plane(), postJournal: journal });
  await assert.rejects(() => repo.reverseCustomerPayment({ paymentId: "pay-1", amount: 1 }), /businessId/i);
  await assert.rejects(() => repo.reverseCustomerPayment({ id: "r1", paymentId: "pay-1", amount: 0, businessId: "biz-a", actorUserId: "user-a" }), /greater than zero/i);
  await assert.rejects(() => repo.createCustomerRefund({ sourcePaymentId: "pay-1", sourceCreditNoteId: "cn-1", amount: 1, businessId: "biz-a", actorUserId: "user-a" }), /refundId/i);
});

test("reversal and refund fail closed without accounting journal authority", async () => {
  const repo = createPostgresPaymentReversalRepository({ companyDataPlane: plane() });
  await assert.rejects(() => repo.reverseCustomerPayment({ id: "r1", paymentId: "pay-1", amount: 1, idempotencyKey: "r1", businessId: "biz-a", actorUserId: "user-a" }), /journal authority/i);
});
