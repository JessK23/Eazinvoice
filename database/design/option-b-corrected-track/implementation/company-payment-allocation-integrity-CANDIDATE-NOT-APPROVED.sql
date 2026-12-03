-- EAZINVOICE CANDIDATE ONLY. Depends on payment allocations 038, canonical
-- company columns, and the unresolved balance/reversal policy.
ALTER TABLE IF EXISTS eazinvoice_payment_allocations ADD COLUMN IF NOT EXISTS company_id text;
CREATE INDEX IF NOT EXISTS payment_allocations_company_idx ON eazinvoice_payment_allocations(company_id, payment_id, status);
-- Candidate-only reservation ledger. A pending refund reserves value but is not
-- a completed cash movement; uncertain outcomes remain reserved until review.
CREATE TABLE IF NOT EXISTS eazinvoice_payment_refund_reservations (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  payment_id text NOT NULL,
  allocation_id text,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL,
  status text NOT NULL CHECK (status IN ('requested','pending','processing','completed','failed','cancelled','uncertain','reconciliation_required')),
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE(company_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS payment_refund_reservations_available_idx
  ON eazinvoice_payment_refund_reservations(company_id, payment_id, status);
CREATE OR REPLACE FUNCTION eazinvoice_allocate_payment_atomically(p_allocation_id text, p_company_id text, p_payment_id text, p_invoice_id text, p_amount numeric, p_currency text, p_idempotency_key text) RETURNS text LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE v_payment eazinvoice_payments%ROWTYPE; v_invoice eazinvoice_invoices%ROWTYPE; v_existing text;
BEGIN
  IF p_amount <= 0 OR p_idempotency_key IS NULL OR p_idempotency_key = '' THEN RAISE EXCEPTION 'Invalid allocation request' USING ERRCODE='22023'; END IF;
  SELECT id INTO v_existing FROM eazinvoice_payment_allocations WHERE company_id=p_company_id AND idempotency_key=p_idempotency_key FOR UPDATE;
  IF FOUND THEN RETURN v_existing; END IF;
  SELECT * INTO v_payment FROM eazinvoice_payments WHERE id=p_payment_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND OR v_payment.currency IS DISTINCT FROM p_currency OR v_payment.status NOT IN ('recorded','completed') THEN RAISE EXCEPTION 'Payment is unavailable' USING ERRCODE='23514'; END IF;
  SELECT * INTO v_invoice FROM eazinvoice_invoices WHERE id=p_invoice_id AND company_id=p_company_id FOR UPDATE;
  IF NOT FOUND OR v_invoice.currency IS DISTINCT FROM p_currency OR v_invoice.status IN ('cancelled','void') OR p_amount > v_invoice.balance_amount THEN RAISE EXCEPTION 'Invoice balance is unavailable' USING ERRCODE='23514'; END IF;
  IF p_amount > v_payment.amount
      - COALESCE((SELECT sum(allocated_amount) FROM eazinvoice_payment_allocations WHERE company_id=p_company_id AND payment_id=p_payment_id AND status='active'),0)
      - COALESCE((SELECT sum(amount) FROM eazinvoice_payment_refund_reservations WHERE company_id=p_company_id AND payment_id=p_payment_id AND status IN ('requested','pending','processing','uncertain','reconciliation_required')),0)
    THEN RAISE EXCEPTION 'Payment balance is unavailable' USING ERRCODE='23514'; END IF;
  INSERT INTO eazinvoice_payment_allocations(id,business_id,company_id,payment_id,invoice_id,allocated_amount,currency,idempotency_key) VALUES (p_allocation_id,(SELECT business_id FROM eazinvoice_companies WHERE id=p_company_id),p_company_id,p_payment_id,p_invoice_id,p_amount,p_currency,p_idempotency_key);
  UPDATE eazinvoice_invoices SET paid_amount=paid_amount+p_amount, balance_amount=balance_amount-p_amount, payment_status=CASE WHEN balance_amount-p_amount=0 THEN 'paid' ELSE payment_status END, updated_at=now() WHERE id=p_invoice_id;
  RETURN p_allocation_id;
END; $$;
