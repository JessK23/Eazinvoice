-- EAZINVOICE DESIGN ARTIFACT ONLY. NOT AN EXECUTABLE MIGRATION.
-- No migration number, manifest registration, RLS activation, backfill or
-- financial operation is authorized by this file.
-- Future implementation must establish the canonical company identity before
-- company-scoped accounting constraints or application activation.

-- Ownership policy (future implementation):
-- user_id = individual account; business_id = parent; company_id = workspace.
-- Company-owned accounting rows require both a valid company and its parent.
-- business_id alone is never an accounting ownership substitute.

-- Future constraint patterns, adapted to actual baseline-025 names only after
-- a schema review and historical ownership audit:
--   invoices(company_id, customer_id) -> customers(company_id, id)
--   bills(company_id, vendor_id) -> vendors(company_id, id)
--   payment_allocations(company_id, payment_id) -> payments(company_id, id)
--   payment_allocations(company_id, invoice_id) -> invoices(company_id, id)
-- Every additional financial reference must use the same-company composite
-- relationship, or an explicitly authorized inter-company workflow reference.

-- Ownership is immutable for ordinary accounting operations. Historical
-- correction requires a separately authorized, auditable remediation process.
-- No destructive cascade or automatic default-company assignment is allowed.
