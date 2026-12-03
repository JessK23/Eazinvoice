function required(value, name) {
  const result = String(value || "").trim();
  if (!result) throw new Error(`${name} is required.`);
  return result;
}

function money(value, name) {
  const result = Number(value);
  if (!Number.isFinite(result) || result <= 0) throw new Error(`${name} must be greater than zero.`);
  return result;
}

function paymentRow(row) {
  if (!row) return null;
  const record = row.record && typeof row.record === "object" ? row.record : {};
  return { ...record, id: row.id, ownerUserId: row.owner_user_id, businessId: row.business_id, invoiceId: row.invoice_id, amount: Number(row.amount), currency: row.currency, mode: row.mode, reference: row.reference, paymentDate: row.payment_date, status: row.status, idempotencyKey: row.idempotency_key, createdAt: row.created_at, updatedAt: row.updated_at };
}

function allocationRow(row) {
  return row ? { ...row, businessId: row.business_id, paymentId: row.payment_id, invoiceId: row.invoice_id, allocatedAmount: Number(row.allocated_amount), idempotencyKey: row.idempotency_key, createdByUserId: row.created_by_user_id, createdAt: row.created_at, updatedAt: row.updated_at } : null;
}

function context(input, permission) {
  return { businessId: required(input.businessId || input.companyId, "businessId"), actorUserId: required(input.actorUserId || input.userId, "actorUserId"), permission };
}

export function createPostgresPaymentRepository({ companyDataPlane } = {}) {
  if (!companyDataPlane || typeof companyDataPlane.transaction !== "function") throw new Error("PostgreSQL payment repository requires the restricted company data plane.");
  return Object.freeze({
    async create(input = {}) {
      const scoped = context(input, "accounting:write");
      const id = required(input.id, "paymentId");
      const amountValue = money(input.amount, "amount");
      return companyDataPlane.transaction(scoped, async (client, auth) => {
        if (input.invoiceId) {
          const invoice = await client.query("select 1 from public.eazinvoice_invoices where id = $1 and company_id = $2", [input.invoiceId, auth.businessId]);
          if (!invoice.rowCount) throw new Error("Invoice does not belong to this company.");
        }
        const result = await client.query("insert into public.eazinvoice_payments (id, owner_user_id, business_id, invoice_id, amount, currency, mode, reference, payment_date, status, idempotency_key, record) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb) on conflict (business_id, idempotency_key) do nothing returning *", [id, auth.actorUserId, auth.businessId, input.invoiceId || null, amountValue, input.currency || "INR", input.mode || null, input.reference || null, input.paymentDate || null, input.status || "recorded", input.idempotencyKey || null, JSON.stringify(input.record && typeof input.record === "object" ? input.record : {})]);
        if (!result.rowCount) {
          const replay = await client.query("select * from public.eazinvoice_payments where business_id = $1 and idempotency_key = $2", [auth.businessId, input.idempotencyKey]);
          return paymentRow(replay.rows[0]);
        }
        return paymentRow(result.rows[0]);
      });
    },
    async list({ businessId, actorUserId } = {}) {
      const scoped = context({ businessId, actorUserId }, "accounting:read");
      return companyDataPlane.transaction(scoped, async (client, auth) => {
        const result = await client.query("select * from public.eazinvoice_payments where business_id = $1 order by payment_date desc nulls last, created_at desc", [auth.businessId]);
        return result.rows.map(paymentRow);
      });
    },
    async get({ id, businessId, actorUserId } = {}) {
      const scoped = context({ businessId, actorUserId }, "accounting:read");
      const paymentId = required(id, "paymentId");
      return companyDataPlane.transaction(scoped, async (client, auth) => {
        const result = await client.query("select * from public.eazinvoice_payments where id = $1 and business_id = $2", [paymentId, auth.businessId]);
        return paymentRow(result.rows[0]);
      });
    },
    async listAllocations({ businessId, actorUserId } = {}) {
      const scoped = context({ businessId, actorUserId }, "accounting:read");
      return companyDataPlane.transaction(scoped, async (client, auth) => {
        const result = await client.query("select * from public.eazinvoice_payment_allocations where business_id = $1 and status = 'active' order by created_at desc", [auth.businessId]);
        return result.rows.map(allocationRow);
      });
    },
    async allocate(input = {}) {
      const scoped = context(input, "accounting:write");
      const allocationId = required(input.id, "allocationId");
      const paymentId = required(input.paymentId, "paymentId");
      const invoiceId = required(input.invoiceId, "invoiceId");
      const amountValue = money(input.allocatedAmount, "allocatedAmount");
      const idempotencyKey = required(input.idempotencyKey, "idempotencyKey");
      return companyDataPlane.transaction(scoped, async (client, auth) => {
        const replay = await client.query("select * from public.eazinvoice_payment_allocations where business_id = $1 and idempotency_key = $2", [auth.businessId, idempotencyKey]);
        if (replay.rowCount) return allocationRow(replay.rows[0]);
        const payment = await client.query("select * from public.eazinvoice_payments where id = $1 and business_id = $2 for update", [paymentId, auth.businessId]);
        const invoice = await client.query("select * from public.eazinvoice_invoices where id = $1 and company_id = $2 for update", [invoiceId, auth.businessId]);
        if (!payment.rowCount || !invoice.rowCount) throw new Error("Payment and invoice must belong to this company.");
        const allocated = await client.query("select coalesce(sum(allocated_amount),0) as total from public.eazinvoice_payment_allocations where business_id = $1 and payment_id = $2 and status = 'active'", [auth.businessId, paymentId]);
        const used = Number(allocated.rows[0].total || 0);
        const paymentAmount = Number(payment.rows[0].amount || 0);
        const balance = Number(invoice.rows[0].balance_amount || invoice.rows[0].total || 0);
        if (used + amountValue > paymentAmount || amountValue > balance) throw new Error("Allocation exceeds the available payment or invoice balance.");
        const result = await client.query("insert into public.eazinvoice_payment_allocations (id,business_id,payment_id,invoice_id,allocated_amount,currency,status,idempotency_key,created_by_user_id) values ($1,$2,$3,$4,$5,$6,'active',$7,$8) returning *", [allocationId, auth.businessId, paymentId, invoiceId, amountValue, input.currency || payment.rows[0].currency || "INR", idempotencyKey, auth.actorUserId]);
        await client.query("update public.eazinvoice_invoices set paid_amount = paid_amount + $1, balance_amount = greatest(total - (paid_amount + $1), 0), payment_status = case when total <= paid_amount + $1 then 'paid' else 'partial' end, updated_at = now() where id = $2 and company_id = $3", [amountValue, invoiceId, auth.businessId]);
        return allocationRow(result.rows[0]);
      });
    },
  });
}
