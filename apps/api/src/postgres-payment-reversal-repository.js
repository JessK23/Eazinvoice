function required(value, name) {
  const result = String(value || "").trim();
  if (!result) throw new Error(`${name} is required.`);
  return result;
}
function positive(value, name) {
  const result = Number(value);
  if (!Number.isFinite(result) || result <= 0) throw new Error(`${name} must be greater than zero.`);
  return result;
}
function scoped(input, permission) {
  return { businessId: required(input.businessId || input.companyId, "businessId"), actorUserId: required(input.actorUserId || input.userId, "actorUserId"), permission };
}
function mapped(row) {
  return row ? { ...row, businessId: row.business_id, originalPaymentId: row.original_payment_id, invoiceId: row.invoice_id, amount: Number(row.amount), idempotencyKey: row.idempotency_key, createdByUserId: row.created_by_user_id } : null;
}

export function createPostgresPaymentReversalRepository({ companyDataPlane, postJournal } = {}) {
  if (!companyDataPlane || typeof companyDataPlane.transaction !== "function") throw new Error("Payment reversal repository requires the restricted company data plane.");
  return Object.freeze({
    async reverseCustomerPayment(input = {}) {
      const context = scoped(input, "accounting:write");
      const id = required(input.id, "reversalId");
      const paymentId = required(input.originalPaymentId || input.paymentId, "originalPaymentId");
      const amount = positive(input.amount, "amount");
      const idempotencyKey = required(input.idempotencyKey, "idempotencyKey");
      if (typeof postJournal !== "function") throw new Error("Payment reversal accounting journal authority is not configured.");
      return companyDataPlane.transaction(context, async (client, auth) => {
        const replay = await client.query("select * from public.eazinvoice_payment_reversals where business_id = $1 and idempotency_key = $2", [auth.businessId, idempotencyKey]);
        if (replay.rowCount) return mapped(replay.rows[0]);
        const payment = await client.query("select * from public.eazinvoice_payments where id = $1 and business_id = $2 for update", [paymentId, auth.businessId]);
        if (!payment.rowCount) throw new Error("Payment not found in this company.");
        const already = await client.query("select 1 from public.eazinvoice_payment_reversals where business_id = $1 and original_payment_id = $2 and status = 'posted'", [auth.businessId, paymentId]);
        if (already.rowCount) throw new Error("Payment has already been reversed.");
        if (amount > Number(payment.rows[0].amount || 0)) throw new Error("Reversal exceeds the payment amount.");
        const allocations = await client.query("select invoice_id, allocated_amount from public.eazinvoice_payment_allocations where business_id = $1 and payment_id = $2 and status = 'active' for update", [auth.businessId, paymentId]);
        for (const allocation of allocations.rows) {
          await client.query("update public.eazinvoice_invoices set paid_amount = greatest(paid_amount - $1, 0), balance_amount = least(total, balance_amount + $1), payment_status = case when greatest(paid_amount - $1, 0) = 0 then 'unpaid' else 'partial' end, updated_at = now() where id = $2 and company_id = $3", [Number(allocation.allocated_amount), allocation.invoice_id, auth.businessId]);
        }
        await client.query("update public.eazinvoice_payment_allocations set status = 'reversed', updated_at = now() where business_id = $1 and payment_id = $2 and status = 'active'", [auth.businessId, paymentId]);
        const result = await client.query("insert into public.eazinvoice_payment_reversals (id,business_id,owner_user_id,original_payment_id,invoice_id,amount,currency,reason,status,reversal_date,idempotency_key,created_by_user_id) values ($1,$2,$3,$4,$5,$6,$7,$8,'posted',current_date,$9,$10) returning *", [id, auth.businessId, auth.actorUserId, paymentId, payment.rows[0].invoice_id || null, amount, input.currency || payment.rows[0].currency || "INR", input.reason || null, idempotencyKey, auth.actorUserId]);
        const journal = await postJournal({ client, businessId: auth.businessId, actorUserId: auth.actorUserId, sourceType: "customer_payment_reversal", sourceId: id, originalSourceId: paymentId, amount, currency: input.currency || payment.rows[0].currency || "INR" });
        await client.query("update public.eazinvoice_payment_reversals set journal_id = $1 where id = $2 and business_id = $3", [journal.id, id, auth.businessId]);
        return mapped(result.rows[0]);
      });
    },
    async createCustomerRefund(input = {}) {
      const context = scoped(input, "accounting:write");
      const id = required(input.id, "refundId");
      const creditNoteId = required(input.sourceCreditNoteId || input.creditNoteId, "sourceCreditNoteId");
      const paymentId = required(input.sourcePaymentId || input.paymentId, "sourcePaymentId");
      const amount = positive(input.amount, "amount");
      const idempotencyKey = required(input.idempotencyKey, "idempotencyKey");
      if (typeof postJournal !== "function") throw new Error("Customer refund accounting journal authority is not configured.");
      return companyDataPlane.transaction(context, async (client, auth) => {
        const replay = await client.query("select * from public.eazinvoice_customer_refunds where business_id = $1 and idempotency_key = $2", [auth.businessId, idempotencyKey]);
        if (replay.rowCount) return replay.rows[0];
        const payment = await client.query("select * from public.eazinvoice_payments where id = $1 and business_id = $2 for update", [paymentId, auth.businessId]);
        const credit = await client.query("select 1 from public.eazinvoice_credit_notes where id = $1 and business_id = $2", [creditNoteId, auth.businessId]);
        if (!payment.rowCount || !credit.rowCount) throw new Error("Payment and credit note must belong to this company.");
        const refunded = await client.query("select coalesce(sum(amount),0) as total from public.eazinvoice_customer_refunds where business_id = $1 and source_payment_id = $2 and status in ('processed','posted')", [auth.businessId, paymentId]);
        if (Number(refunded.rows[0].total || 0) + amount > Number(payment.rows[0].amount || 0)) throw new Error("Refund exceeds the refundable payment amount.");
        const result = await client.query("insert into public.eazinvoice_customer_refunds (id,business_id,owner_user_id,source_credit_note_id,source_invoice_id,source_payment_id,amount,currency,reason,status,refund_date,idempotency_key,created_by_user_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'processed',current_date,$10,$11) returning *", [id, auth.businessId, auth.actorUserId, creditNoteId, payment.rows[0].invoice_id || null, paymentId, amount, input.currency || payment.rows[0].currency || "INR", input.reason || null, idempotencyKey, auth.actorUserId]);
        const journal = await postJournal({ client, businessId: auth.businessId, actorUserId: auth.actorUserId, sourceType: "customer_refund", sourceId: id, originalSourceId: paymentId, amount, currency: input.currency || payment.rows[0].currency || "INR" });
        await client.query("update public.eazinvoice_customer_refunds set journal_id = $1 where id = $2 and business_id = $3", [journal.id, id, auth.businessId]);
        return result.rows[0];
      });
    },
  });
}
