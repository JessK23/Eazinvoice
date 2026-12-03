-- CANDIDATE ONLY; R3.3 supplemental historical audit. READ-ONLY when run.
-- No repair, mapping, backfill, recalculation, ledger update, or migration.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '10s';

-- Row-level ownership checks; catalog presence is not a financial-record audit.
SELECT 'vendor_bills_missing_ownership' AS check_name,count(*) AS violation_count FROM eazinvoice_vendor_bills WHERE company_id IS NULL OR business_id IS NULL;
SELECT 'credit_notes_missing_ownership',count(*) FROM eazinvoice_credit_notes WHERE company_id IS NULL OR business_id IS NULL;
SELECT 'vendor_credits_missing_ownership',count(*) FROM eazinvoice_vendor_credits WHERE company_id IS NULL OR business_id IS NULL;
SELECT 'payment_reversals_missing_ownership',count(*) FROM eazinvoice_payment_reversals WHERE company_id IS NULL OR business_id IS NULL;
SELECT 'vendor_payment_reversals_missing_ownership',count(*) FROM eazinvoice_vendor_payment_reversals WHERE company_id IS NULL OR business_id IS NULL;
SELECT 'customer_refunds_missing_ownership',count(*) FROM eazinvoice_customer_refunds WHERE company_id IS NULL OR business_id IS NULL;
SELECT 'vendor_refunds_missing_ownership',count(*) FROM eazinvoice_vendor_refunds WHERE company_id IS NULL OR business_id IS NULL;

SELECT 'a2_vendor_bills_invalid_company' AS check_name,count(*) AS violation_count
FROM eazinvoice_vendor_bills x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id
WHERE c.id IS NULL;
SELECT 'a2_credit_notes_invalid_company',count(*) FROM eazinvoice_credit_notes x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE c.id IS NULL;
SELECT 'a2_vendor_credits_invalid_company',count(*) FROM eazinvoice_vendor_credits x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE c.id IS NULL;
SELECT 'a2_payment_reversals_invalid_company',count(*) FROM eazinvoice_payment_reversals x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE c.id IS NULL;
SELECT 'a2_vendor_payment_reversals_invalid_company',count(*) FROM eazinvoice_vendor_payment_reversals x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE c.id IS NULL;
SELECT 'a2_customer_refunds_invalid_company',count(*) FROM eazinvoice_customer_refunds x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE c.id IS NULL;
SELECT 'a2_vendor_refunds_invalid_company',count(*) FROM eazinvoice_vendor_refunds x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE c.id IS NULL;

-- Financial parent and same-company lineage checks.
SELECT 'vendor_bill_vendor_orphan_or_cross_company',count(*) FROM eazinvoice_vendor_bills b LEFT JOIN eazinvoice_vendors v ON v.id=b.vendor_id AND v.company_id=b.company_id AND v.business_id=b.business_id WHERE b.vendor_id IS NOT NULL AND v.id IS NULL;
SELECT 'credit_note_invoice_or_customer_mismatch',count(*) FROM eazinvoice_credit_notes n LEFT JOIN eazinvoice_invoices i ON i.id=n.source_invoice_id AND i.company_id=n.company_id AND i.business_id=n.business_id LEFT JOIN eazinvoice_customers c ON c.id=n.customer_id AND c.company_id=n.company_id AND c.business_id=n.business_id WHERE i.id IS NULL OR (n.customer_id IS NOT NULL AND c.id IS NULL);
SELECT 'vendor_credit_bill_or_vendor_mismatch',count(*) FROM eazinvoice_vendor_credits x LEFT JOIN eazinvoice_vendor_bills b ON b.id=x.source_vendor_bill_id AND b.company_id=x.company_id AND b.business_id=x.business_id LEFT JOIN eazinvoice_vendors v ON v.id=x.vendor_id AND v.company_id=x.company_id AND v.business_id=x.business_id WHERE b.id IS NULL OR (x.vendor_id IS NOT NULL AND v.id IS NULL);
SELECT 'customer_reversal_payment_or_invoice_mismatch',count(*) FROM eazinvoice_payment_reversals r LEFT JOIN eazinvoice_payments p ON p.id=r.original_payment_id AND p.company_id=r.company_id AND p.business_id=r.business_id LEFT JOIN eazinvoice_invoices i ON i.id=r.invoice_id AND i.company_id=r.company_id AND i.business_id=r.business_id WHERE p.id IS NULL OR (r.invoice_id IS NOT NULL AND i.id IS NULL);
SELECT 'vendor_reversal_payment_bill_vendor_mismatch',count(*) FROM eazinvoice_vendor_payment_reversals r LEFT JOIN eazinvoice_payments p ON p.id=r.original_payment_id AND p.company_id=r.company_id AND p.business_id=r.business_id LEFT JOIN eazinvoice_vendor_bills b ON b.id=r.vendor_bill_id AND b.company_id=r.company_id AND b.business_id=r.business_id LEFT JOIN eazinvoice_vendors v ON v.id=r.vendor_id AND v.company_id=r.company_id AND v.business_id=r.business_id WHERE p.id IS NULL OR (r.vendor_bill_id IS NOT NULL AND b.id IS NULL) OR (r.vendor_id IS NOT NULL AND v.id IS NULL);
SELECT 'customer_refund_lineage_mismatch',count(*) FROM eazinvoice_customer_refunds r LEFT JOIN eazinvoice_credit_notes n ON n.id=r.source_credit_note_id AND n.company_id=r.company_id AND n.business_id=r.business_id LEFT JOIN eazinvoice_invoices i ON i.id=r.source_invoice_id AND i.company_id=r.company_id AND i.business_id=r.business_id LEFT JOIN eazinvoice_payments p ON p.id=r.source_payment_id AND p.company_id=r.company_id AND p.business_id=r.business_id LEFT JOIN eazinvoice_customers c ON c.id=r.customer_id AND c.company_id=r.company_id AND c.business_id=r.business_id WHERE n.id IS NULL OR (r.source_invoice_id IS NOT NULL AND i.id IS NULL) OR (r.source_payment_id IS NOT NULL AND p.id IS NULL) OR (r.customer_id IS NOT NULL AND c.id IS NULL);
SELECT 'vendor_refund_lineage_mismatch',count(*) FROM eazinvoice_vendor_refunds r LEFT JOIN eazinvoice_vendor_credits c ON c.id=r.source_vendor_credit_id AND c.company_id=r.company_id AND c.business_id=r.business_id LEFT JOIN eazinvoice_vendor_bills b ON b.id=r.source_vendor_bill_id AND b.company_id=r.company_id AND b.business_id=r.business_id LEFT JOIN eazinvoice_payments p ON p.id=r.source_vendor_payment_id AND p.company_id=r.company_id AND p.business_id=r.business_id LEFT JOIN eazinvoice_vendors v ON v.id=r.vendor_id AND v.company_id=r.company_id AND v.business_id=r.business_id WHERE c.id IS NULL OR (r.source_vendor_bill_id IS NOT NULL AND b.id IS NULL) OR (r.source_vendor_payment_id IS NOT NULL AND p.id IS NULL) OR (r.vendor_id IS NOT NULL AND v.id IS NULL);
SELECT 'allocation_payment_invoice_mismatch',count(*) FROM eazinvoice_payment_allocations a LEFT JOIN eazinvoice_payments p ON p.id=a.payment_id AND p.company_id=a.company_id AND p.business_id=a.business_id LEFT JOIN eazinvoice_invoices i ON i.id=a.invoice_id AND i.company_id=a.company_id AND i.business_id=a.business_id WHERE p.id IS NULL OR i.id IS NULL;
SELECT 'reservation_payment_allocation_mismatch',count(*) FROM eazinvoice_payment_refund_reservations r LEFT JOIN eazinvoice_payments p ON p.id=r.payment_id AND p.company_id=r.company_id AND p.business_id=r.business_id LEFT JOIN eazinvoice_payment_allocations a ON a.id=r.allocation_id AND a.payment_id=r.payment_id AND a.company_id=r.company_id AND a.business_id=r.business_id WHERE p.id IS NULL OR (r.allocation_id IS NOT NULL AND a.id IS NULL);
SELECT 'candidate_reversal_or_refund_lineage_mismatch',count(*) FROM eazinvoice_candidate_refund_events e LEFT JOIN eazinvoice_payment_refund_reservations r ON r.id=e.reservation_id AND r.payment_id=e.payment_id AND r.company_id=e.company_id AND r.business_id=e.business_id LEFT JOIN eazinvoice_payment_allocations a ON a.id=e.allocation_id AND a.payment_id=e.payment_id AND a.company_id=e.company_id WHERE r.id IS NULL OR (e.allocation_id IS NOT NULL AND a.id IS NULL);
SELECT 'credit_note_invoice_customer_identity_mismatch',count(*) FROM eazinvoice_credit_notes n JOIN eazinvoice_invoices i ON i.id=n.source_invoice_id WHERE n.customer_id IS DISTINCT FROM i.customer_id;
SELECT 'refund_reservation_allocation_identity_mismatch',count(*) FROM eazinvoice_payment_refund_reservations r LEFT JOIN eazinvoice_payment_allocations a ON a.id=r.allocation_id WHERE r.allocation_id IS NOT NULL AND (a.id IS NULL OR a.payment_id IS DISTINCT FROM r.payment_id);

-- Historical payment classification is report-only; NULL and empty strings are distinct findings.
SELECT 'payment_unallocated_customer',count(*) FROM eazinvoice_payments p WHERE p.payment_direction='customer' AND p.invoice_id IS NULL AND p.customer_id IS NOT NULL;
SELECT 'payment_allocated_customer',count(*) FROM eazinvoice_payments p WHERE p.payment_direction='customer' AND p.invoice_id IS NOT NULL AND p.customer_id IS NOT NULL;
SELECT 'payment_vendor',count(*) FROM eazinvoice_payments p WHERE p.payment_direction='vendor' AND p.vendor_bill_id IS NOT NULL AND p.vendor_id IS NOT NULL;
SELECT 'payment_ambiguous_direction_or_identity',count(*) FROM eazinvoice_payments p WHERE p.payment_direction IS NULL OR btrim(coalesce(p.payment_direction,''))='' OR (p.customer_id IS NOT NULL AND (p.vendor_bill_id IS NOT NULL OR p.vendor_id IS NOT NULL)) OR (p.payment_direction NOT IN ('customer','vendor'));
SELECT 'payment_empty_vs_null_identity',count(*) FROM eazinvoice_payments p WHERE (p.customer_id='' OR p.vendor_id='' OR p.vendor_bill_id='');
SELECT 'payment_missing_customer_companion',count(*) FROM eazinvoice_payments p WHERE p.payment_direction='customer' AND p.customer_id IS NULL;
SELECT 'payment_missing_vendor_companion',count(*) FROM eazinvoice_payments p WHERE p.payment_direction='vendor' AND (p.vendor_id IS NULL OR p.vendor_bill_id IS NULL);
SELECT 'payment_unresolved_mapping',count(*) FROM eazinvoice_payments p LEFT JOIN eazinvoice_customers c ON c.id=p.customer_id AND c.company_id=p.company_id LEFT JOIN eazinvoice_vendors v ON v.id=p.vendor_id AND v.company_id=p.company_id WHERE (p.customer_id IS NOT NULL AND c.id IS NULL) OR (p.vendor_id IS NOT NULL AND v.id IS NULL);

COMMIT;
