-- EAZINVOICE CANDIDATE ONLY. READ-ONLY AUDIT QUERIES; DO NOT EXECUTE IN THIS PHASE.
-- The statements below are intentionally explicit and contain no UPDATE/DELETE.

-- Missing ownership on source-confirmed company resources.
SELECT 'eazinvoice_invoices' AS table_name, count(*) AS missing_company_rows
FROM eazinvoice_invoices WHERE company_id IS NULL;
SELECT 'eazinvoice_payments' AS table_name, count(*) AS missing_company_rows
FROM eazinvoice_payments WHERE company_id IS NULL;
SELECT 'eazinvoice_customers' AS table_name, count(*) AS missing_company_rows
FROM eazinvoice_customers WHERE company_id IS NULL;
SELECT 'eazinvoice_vendors' AS table_name, count(*) AS missing_company_rows
FROM eazinvoice_vendors WHERE company_id IS NULL;

-- Parent/company mismatches where both identities are available.
SELECT c.id AS company_id, c.business_id, b.id AS business_id
FROM eazinvoice_companies c
LEFT JOIN eazinvoice_businesses b ON b.id = c.business_id
WHERE b.id IS NULL;

-- Cross-company invoice/customer references.
SELECT i.id AS invoice_id, i.company_id AS invoice_company_id,
       c.id AS customer_id, c.company_id AS customer_company_id
FROM eazinvoice_invoices i
JOIN eazinvoice_customers c ON c.id = i.customer_id
WHERE i.company_id IS DISTINCT FROM c.company_id;

-- Cross-company payment allocations.
SELECT pa.id AS allocation_id, pa.company_id,
       p.company_id AS payment_company_id, i.company_id AS invoice_company_id
FROM eazinvoice_payment_allocations pa
LEFT JOIN eazinvoice_payments p ON p.id = pa.payment_id
LEFT JOIN eazinvoice_invoices i ON i.id = pa.invoice_id
WHERE pa.company_id IS DISTINCT FROM p.company_id
   OR pa.company_id IS DISTINCT FROM i.company_id;

-- Duplicate or ambiguous candidate mappings must be resolved explicitly.
SELECT company_id, id, count(*) AS duplicate_count
FROM eazinvoice_invoices
WHERE company_id IS NOT NULL
GROUP BY company_id, id HAVING count(*) > 1;

-- Legitimate inter-company records must be reviewed separately, not treated as
-- ordinary same-company allocations.
SELECT table_name, disposition
FROM eazinvoice_candidate_company_ownership_requirements
WHERE ownership_class = 'company'
ORDER BY table_name;
