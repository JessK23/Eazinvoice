import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresPaymentAllocationRepository } from "../apps/api/src/postgres-payment-allocation-repository.js";

function tx(rows = {}) {
  const calls = [];
  return { calls, transaction: async (callback) => callback({ async query(sql, values = []) { calls.push({ sql, values }); if (/eazinvoice_payments/i.test(sql)) return { rows: [rows.payment].filter(Boolean) }; if (/eazinvoice_invoices/i.test(sql)) return { rows: [rows.invoice].filter(Boolean) }; if (/idempotency_key/i.test(sql)) return { rows: [] }; if (/sum\(/i.test(sql)) return { rows: [{ total: 0 }] }; return { rows: [{ id: values[0], business_id: values[1], payment_id: values[2], invoice_id: values[3], allocated_amount: values[4] }] }; } }) };
}

test("allocation locks matching payment and invoice and persists one allocation", async () => {
  const t = tx({ payment: { id: "p1", business_id: "b1", amount: 100, currency: "INR" }, invoice: { id: "i1", company_id: "b1", currency: "INR" } });
  const result = await createPostgresPaymentAllocationRepository(t).allocate({ id: "a1", businessId: "b1", paymentId: "p1", invoiceId: "i1", amount: 40, currency: "INR", idempotencyKey: "k1" });
  assert.equal(result.idempotentReplay, false); assert.match(t.calls[0].sql, /for update/i); assert.match(t.calls[1].sql, /for update/i);
});

test("incomplete allocation identity fails before transaction", async () => {
  let called = false; const repo = createPostgresPaymentAllocationRepository({ transaction: async () => { called = true; } });
  await assert.rejects(() => repo.allocate({ businessId: "b1" }), /identity is incomplete/); assert.equal(called, false);
});

test("transaction-aware allocation uses only the supplied client", async () => {
  const calls = [];
  const client = { async query(sql, values = []) { calls.push({ sql, values }); if (/from eazinvoice_payments/i.test(sql)) return { rows: [{ id: "p1", business_id: "b1", amount: 100, currency: "INR" }] }; if (/from eazinvoice_invoices/i.test(sql)) return { rows: [{ id: "i1", company_id: "b1", currency: "INR" }] }; if (/sum\(/i.test(sql)) return { rows: [{ total: 0 }] }; if (/idempotency_key/i.test(sql)) return { rows: [] }; return { rows: [{ id: "a1" }] }; } };
  const repo = createPostgresPaymentAllocationRepository({ transaction: async () => { throw new Error("independent transaction must not be used"); } });
  const result = await repo.allocateInTransaction(client, { id: "a1", businessId: "b1", paymentId: "p1", invoiceId: "i1", amount: 10, currency: "INR", idempotencyKey: "shared" });
  assert.equal(result.idempotentReplay, false);
  assert.equal(calls.some((call) => /begin|commit|rollback/i.test(call.sql)), false);
});
