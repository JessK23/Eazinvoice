export function createPostgresPaymentAllocationRepository({ transaction }) {
  if (typeof transaction !== "function") throw new TypeError("A transaction function is required.");
  return {
    async allocateInTransaction(client, input) {
      if (!client || typeof client.query !== "function") throw new TypeError("A caller-owned transaction client is required.");
      if (!input.businessId || !input.paymentId || !input.invoiceId || !input.idempotencyKey) throw new Error("Payment allocation identity is incomplete.");
      if (!(Number(input.amount) > 0)) throw new Error("Payment allocation amount must be positive.");
      const payment = (await client.query("select * from eazinvoice_payments where id = $1 and business_id = $2 for update", [input.paymentId, input.businessId])).rows[0];
      const invoice = (await client.query("select * from eazinvoice_invoices where id = $1 and company_id = $2 for update", [input.invoiceId, input.businessId])).rows[0];
      if (!payment || !invoice) throw new Error("Payment and invoice must belong to the same business.");
      if (String(payment.currency || "").toUpperCase() !== String(input.currency || "").toUpperCase() || String(invoice.currency || "").toUpperCase() !== String(input.currency || "").toUpperCase()) throw new Error("Payment allocation currency must match.");
      const duplicate = (await client.query("select * from eazinvoice_payment_allocations where business_id = $1 and idempotency_key = $2 for update", [input.businessId, input.idempotencyKey])).rows[0];
      if (duplicate) return { allocation: duplicate, idempotentReplay: true };
      const allocated = await client.query("select coalesce(sum(allocated_amount),0)::numeric as total from eazinvoice_payment_allocations where business_id = $1 and payment_id = $2 and status = 'active'", [input.businessId, input.paymentId]);
      if (Number(input.amount) > Number(payment.amount || 0) - Number(allocated.rows[0].total || 0)) throw new Error("Payment allocation exceeds available payment amount.");
      const allocation = (await client.query("insert into eazinvoice_payment_allocations (id,business_id,payment_id,invoice_id,allocated_amount,currency,idempotency_key,created_by_user_id) values ($1,$2,$3,$4,$5,$6,$7,$8) returning *", [input.id, input.businessId, input.paymentId, input.invoiceId, Number(input.amount), input.currency, input.idempotencyKey, input.actorUserId || null])).rows[0];
      return { allocation, idempotentReplay: false };
    },
    async listActiveForPayment(client, businessId, paymentId) {
      const result = await client.query("select * from eazinvoice_payment_allocations where business_id = $1 and payment_id = $2 and status = 'active' order by created_at", [businessId, paymentId]);
      return result.rows;
    },
    async allocate(input) {
      if (typeof transaction !== "function") throw new TypeError("A transaction owner is required.");
      if (!input.businessId || !input.paymentId || !input.invoiceId || !input.idempotencyKey) throw new Error("Payment allocation identity is incomplete.");
      if (!(Number(input.amount) > 0)) throw new Error("Payment allocation amount must be positive.");
      return transaction((client) => this.allocateInTransaction(client, input));
    },
  };
}
