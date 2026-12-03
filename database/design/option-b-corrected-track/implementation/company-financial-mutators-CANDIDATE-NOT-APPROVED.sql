-- EAZINVOICE CANDIDATE ONLY. R2.3 internal financial mutators.
-- R4 must supply trusted caller/capability enforcement before approval.
CREATE TABLE IF NOT EXISTS eazinvoice_candidate_allocation_reversals (
  id text PRIMARY KEY, company_id text NOT NULL, allocation_id text NOT NULL,
  payment_id text NOT NULL, invoice_id text NOT NULL, amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL, reason text NOT NULL, idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(company_id, idempotency_key)
);
CREATE TABLE IF NOT EXISTS eazinvoice_candidate_refund_events (
  id text PRIMARY KEY, company_id text NOT NULL, payment_id text NOT NULL, allocation_id text,
  amount numeric(14,2) NOT NULL CHECK (amount > 0), currency text NOT NULL,
  status text NOT NULL CHECK (status IN ('completed','failed','cancelled','uncertain','reconciliation_required')),
  reservation_id text NOT NULL, provider_event_id text, idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(company_id, idempotency_key),
  UNIQUE(company_id, provider_event_id)
);
CREATE TABLE IF NOT EXISTS eazinvoice_candidate_payment_reversals (
  id text PRIMARY KEY, company_id text NOT NULL, payment_id text NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0), currency text NOT NULL,
  reason text NOT NULL, idempotency_key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, idempotency_key)
);

CREATE OR REPLACE FUNCTION eazinvoice_reverse_allocation_atomically(
  p_reversal_id text, p_company_id text, p_allocation_id text, p_amount numeric,
  p_reason text, p_idempotency_key text
) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE a record; v_reversed numeric; v_reserve numeric;
BEGIN
  IF p_amount <= 0 OR p_reason IS NULL OR p_reason = '' OR p_idempotency_key IS NULL OR p_idempotency_key = '' THEN RAISE EXCEPTION 'Invalid allocation reversal' USING ERRCODE='22023'; END IF;
  SELECT id INTO a FROM eazinvoice_candidate_allocation_reversals WHERE company_id=p_company_id AND idempotency_key=p_idempotency_key FOR UPDATE;
  IF FOUND THEN RETURN a.id; END IF;
  SELECT pa.*, i.currency AS invoice_currency INTO a FROM eazinvoice_payment_allocations pa JOIN eazinvoice_invoices i ON i.id=pa.invoice_id AND i.company_id=pa.company_id WHERE pa.id=p_allocation_id AND pa.company_id=p_company_id FOR UPDATE;
  IF NOT FOUND OR a.status <> 'active' OR a.currency IS DISTINCT FROM a.invoice_currency THEN RAISE EXCEPTION 'Allocation is not reversible' USING ERRCODE='23514'; END IF;
  PERFORM 1 FROM eazinvoice_payments WHERE id=a.payment_id AND company_id=p_company_id FOR UPDATE;
  SELECT COALESCE(sum(amount),0) INTO v_reversed FROM eazinvoice_candidate_allocation_reversals WHERE company_id=p_company_id AND allocation_id=p_allocation_id;
  SELECT COALESCE(sum(amount),0) INTO v_reserve FROM eazinvoice_payment_refund_reservations WHERE company_id=p_company_id AND payment_id=a.payment_id AND allocation_id=p_allocation_id AND status IN ('requested','pending','processing','uncertain','reconciliation_required');
  IF p_amount > a.allocated_amount-v_reversed OR p_amount < v_reserve THEN RAISE EXCEPTION 'Allocation reversal exceeds eligible amount' USING ERRCODE='23514'; END IF;
  INSERT INTO eazinvoice_candidate_allocation_reversals VALUES (p_reversal_id,p_company_id,a.id,a.payment_id,a.invoice_id,p_amount,a.currency,p_reason,p_idempotency_key,now());
  UPDATE eazinvoice_invoices SET paid_amount=paid_amount-p_amount,balance_amount=balance_amount+p_amount,updated_at=now() WHERE id=a.invoice_id AND company_id=p_company_id;
  RETURN p_reversal_id;
END; $$;

CREATE OR REPLACE FUNCTION eazinvoice_complete_refund_atomically(
  p_refund_id text, p_company_id text, p_payment_id text, p_allocation_id text,
  p_amount numeric, p_currency text, p_reservation_id text, p_idempotency_key text, p_provider_event_id text
) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE r record; a record; v_allocated numeric := 0;
BEGIN
  SELECT id INTO r FROM eazinvoice_candidate_refund_events WHERE company_id=p_company_id AND idempotency_key=p_idempotency_key FOR UPDATE;
  IF FOUND THEN RETURN r.id; END IF;
  SELECT * INTO r FROM eazinvoice_payment_refund_reservations WHERE id=p_reservation_id AND company_id=p_company_id AND payment_id=p_payment_id FOR UPDATE;
  IF NOT FOUND OR r.status NOT IN ('requested','pending','processing','uncertain','reconciliation_required') OR r.amount < p_amount OR r.currency IS DISTINCT FROM p_currency THEN RAISE EXCEPTION 'Refund reservation is unavailable' USING ERRCODE='23514'; END IF;
  PERFORM 1 FROM eazinvoice_payments WHERE id=p_payment_id AND company_id=p_company_id FOR UPDATE;
  IF p_allocation_id IS NOT NULL THEN
    SELECT allocated_amount, invoice_id INTO a FROM eazinvoice_payment_allocations WHERE id=p_allocation_id AND payment_id=p_payment_id AND company_id=p_company_id FOR UPDATE;
    IF NOT FOUND OR p_amount > a.allocated_amount THEN RAISE EXCEPTION 'Refund allocation is unavailable' USING ERRCODE='23514'; END IF;
    PERFORM eazinvoice_reverse_allocation_atomically(p_refund_id || ':allocation',p_company_id,p_allocation_id,p_amount,'refund',p_refund_id || ':allocation');
    v_allocated := p_amount;
  END IF;
  INSERT INTO eazinvoice_candidate_refund_events VALUES (p_refund_id,p_company_id,p_payment_id,p_allocation_id,p_amount,p_currency,'completed',p_reservation_id,p_provider_event_id,p_idempotency_key,now());
  UPDATE eazinvoice_payment_refund_reservations SET status='completed',completed_at=now() WHERE id=p_reservation_id;
  RETURN p_refund_id;
END; $$;

CREATE OR REPLACE FUNCTION eazinvoice_reverse_payment_atomically(
  p_reversal_id text, p_company_id text, p_payment_id text, p_amount numeric,
  p_currency text, p_reason text, p_idempotency_key text
) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE p record; v_reversed numeric; v_refunded numeric; v_alloc record;
BEGIN
  SELECT id INTO p FROM eazinvoice_candidate_payment_reversals WHERE company_id=p_company_id AND idempotency_key=p_idempotency_key FOR UPDATE;
  IF FOUND THEN RETURN p.id; END IF;
  SELECT * INTO p FROM eazinvoice_payments WHERE id=p_payment_id AND company_id=p_company_id AND currency=p_currency FOR UPDATE;
  IF NOT FOUND OR p_amount <= 0 OR p_reason IS NULL OR p_reason = '' THEN RAISE EXCEPTION 'Payment reversal is invalid' USING ERRCODE='23514'; END IF;
  SELECT COALESCE(sum(amount),0) INTO v_reversed FROM eazinvoice_candidate_payment_reversals WHERE company_id=p_company_id AND payment_id=p_payment_id;
  SELECT COALESCE(sum(amount),0) INTO v_refunded FROM eazinvoice_candidate_refund_events WHERE company_id=p_company_id AND payment_id=p_payment_id AND status='completed';
  IF p_amount > p.amount-v_reversed-v_refunded THEN RAISE EXCEPTION 'Payment reversal exceeds eligible value' USING ERRCODE='23514'; END IF;
  INSERT INTO eazinvoice_candidate_payment_reversals VALUES(p_reversal_id,p_company_id,p_payment_id,p_amount,p_currency,p_reason,p_idempotency_key,now());
  FOR v_alloc IN SELECT invoice_id,allocated_amount FROM eazinvoice_payment_allocations WHERE company_id=p_company_id AND payment_id=p_payment_id AND status='active' FOR UPDATE LOOP
    EXIT WHEN p_amount <= 0;
    PERFORM eazinvoice_reverse_allocation_atomically(p_reversal_id || ':' || v_alloc.invoice_id,p_company_id,(SELECT id FROM eazinvoice_payment_allocations WHERE company_id=p_company_id AND payment_id=p_payment_id AND invoice_id=v_alloc.invoice_id AND status='active' LIMIT 1),LEAST(p_amount,v_alloc.allocated_amount),'payment reversal',p_reversal_id || ':' || v_alloc.invoice_id);
    p_amount := p_amount-LEAST(p_amount,v_alloc.allocated_amount);
  END LOOP;
  RETURN p_reversal_id;
END; $$;

REVOKE ALL ON FUNCTION eazinvoice_reverse_allocation_atomically(text,text,text,numeric,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_complete_refund_atomically(text,text,text,text,numeric,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION eazinvoice_reverse_payment_atomically(text,text,text,numeric,text,text,text) FROM PUBLIC;
