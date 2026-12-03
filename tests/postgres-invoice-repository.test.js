import assert from "node:assert/strict";
import test from "node:test";
import { createPostgresInvoiceRepository } from "../apps/api/src/postgres-invoice-repository.js";

function plane(queryLog = []) {
  return {
    async transaction(context, operation) {
      assert.ok(context.businessId);
      assert.ok(context.actorUserId);
      assert.ok(context.permission);
      const client = { query: async (text, values) => {
        queryLog.push({ text, values });
        if (text.startsWith("select 1 from public.eazinvoice_customers")) return { rowCount: 1, rows: [{}] };
        if (text.startsWith("select 1 from public.eazinvoice_invoices")) return { rowCount: 0, rows: [] };
        if (text.startsWith("select * from public.eazinvoice_invoices")) return { rowCount: 1, rows: [{ id: "inv-1", company_id: context.businessId, owner_user_id: context.actorUserId, total: "10.00", subtotal: "10.00", discount: "0", tax_amount: "0", paid_amount: "0", balance_amount: "10.00", status: "draft", payment_status: "unpaid", record: {} }] };
        if (text.startsWith("insert into public.eazinvoice_invoices")) return { rowCount: 1, rows: [{ id: "inv-1", company_id: context.businessId, owner_user_id: context.actorUserId, total: "10.00", subtotal: "10.00", discount: "0", tax_amount: "0", paid_amount: "0", balance_amount: "10.00", status: "draft", payment_status: "unpaid", record: {} }] };
        return { rowCount: 1, rows: [] };
      } };
      return operation(client, { ...context, authorization: { authority: "test", actorUserId: context.actorUserId, businessId: context.businessId, permission: context.permission } });
    },
  };
}

test("invoice repository scopes reads and writes through the company data plane", async () => {
  const queries = [];
  const repo = createPostgresInvoiceRepository({ companyDataPlane: plane(queries) });
  const created = await repo.create({ id: "inv-1", businessId: "biz-a", actorUserId: "user-a", customerId: "cust-a", total: 10 });
  assert.equal(created.businessId, "biz-a");
  const listed = await repo.list({ businessId: "biz-a", actorUserId: "user-a" });
  assert.equal(listed[0].businessId, "biz-a");
  assert.match(queries.find((entry) => entry.text.startsWith("select * from public.eazinvoice_invoices")).text, /company_id = \$1/);
});

test("invoice repository rejects missing company, actor and invalid amounts", async () => {
  const repo = createPostgresInvoiceRepository({ companyDataPlane: plane() });
  await assert.rejects(() => repo.list({ actorUserId: "user-a" }), /businessId/i);
  await assert.rejects(() => repo.list({ businessId: "biz-a" }), /actorUserId/i);
  await assert.rejects(() => repo.create({ id: "inv-1", businessId: "biz-a", actorUserId: "user-a", total: -1 }), /non-negative/i);
});

test("invoice repository requires the restricted data plane", () => {
  assert.throws(() => createPostgresInvoiceRepository(), /restricted company data plane/i);
});
