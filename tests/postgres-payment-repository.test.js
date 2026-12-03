import assert from "node:assert/strict";
import test from "node:test";
import { createPostgresPaymentRepository } from "../apps/api/src/postgres-payment-repository.js";

function plane(log = []) {
  return { async transaction(context, operation) {
    assert.ok(context.businessId && context.actorUserId && context.permission);
    const client = { query: async (text, values) => {
      log.push({ text, values });
      if (text.startsWith("select * from public.eazinvoice_payments where id")) return { rowCount: 1, rows: [{ id: "pay-1", business_id: context.businessId, amount: "100", currency: "INR", record: {} }] };
      if (text.startsWith("select * from public.eazinvoice_payments where business_id")) return { rowCount: 1, rows: [{ id: "pay-1", business_id: context.businessId, amount: "100", currency: "INR", record: {} }] };
      if (text.startsWith("select * from public.eazinvoice_payment_allocations where business_id")) return { rowCount: 0, rows: [] };
      if (text.startsWith("select * from public.eazinvoice_payment_allocations where business_id = $1 and idempotency")) return { rowCount: 0, rows: [] };
      if (text.startsWith("select * from public.eazinvoice_invoices")) return { rowCount: 1, rows: [{ id: "inv-1", company_id: context.businessId, total: "100", balance_amount: "100" }] };
      if (text.startsWith("select * from public.eazinvoice_payments where id =")) return { rowCount: 1, rows: [{ id: "pay-1", business_id: context.businessId, amount: "100", currency: "INR" }] };
      if (text.startsWith("select coalesce")) return { rowCount: 1, rows: [{ total: "0" }] };
      if (text.startsWith("insert into public.eazinvoice_payments")) return { rowCount: 1, rows: [{ id: "pay-1", business_id: context.businessId, amount: "100", currency: "INR", record: {} }] };
      if (text.startsWith("insert into public.eazinvoice_payment_allocations")) return { rowCount: 1, rows: [{ id: "alloc-1", business_id: context.businessId, payment_id: "pay-1", invoice_id: "inv-1", allocated_amount: "40", currency: "INR" }] };
      return { rowCount: 1, rows: [] };
    } };
    return operation(client, { ...context, authorization: { authority: "test", actorUserId: context.actorUserId, businessId: context.businessId, permission: context.permission } });
  } };
}

test("payment repository scopes creation and allocation to one company", async () => {
  const log = [];
  const repo = createPostgresPaymentRepository({ companyDataPlane: plane(log) });
  const payment = await repo.create({ id: "pay-1", businessId: "biz-a", actorUserId: "user-a", amount: 100, idempotencyKey: "k1" });
  assert.equal(payment.businessId, "biz-a");
  const allocation = await repo.allocate({ id: "alloc-1", paymentId: "pay-1", invoiceId: "inv-1", allocatedAmount: 40, idempotencyKey: "a1", businessId: "biz-a", actorUserId: "user-a" });
  assert.equal(allocation.businessId, "biz-a");
  assert.ok(log.some((entry) => /business_id/.test(entry.text)));
});

test("payment repository rejects missing scope and invalid amounts", async () => {
  const repo = createPostgresPaymentRepository({ companyDataPlane: plane() });
  await assert.rejects(() => repo.list({ actorUserId: "user-a" }), /businessId/i);
  await assert.rejects(() => repo.create({ id: "pay-1", businessId: "biz-a", actorUserId: "user-a", amount: 0 }), /greater than zero/i);
  await assert.rejects(() => repo.allocate({ paymentId: "pay-1", invoiceId: "inv-1", allocatedAmount: 1, businessId: "biz-a", actorUserId: "user-a" }), /allocationId/i);
});

test("payment repository requires the restricted data plane", () => {
  assert.throws(() => createPostgresPaymentRepository(), /restricted company data plane/i);
});
