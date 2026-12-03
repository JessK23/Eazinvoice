# 17 — Data and persistence inventory

## PostgreSQL entities from migrations

Legacy/state: `eazinvoice_migrations`, `eazinvoice_legacy_snapshots`, `eazinvoice_records`, `eazinvoice_audit_events`, `eazinvoice_state_documents`.

Identity/core: `eazinvoice_users`, `eazinvoice_business_profiles`, `eazinvoice_businesses`, `eazinvoice_customers`, `eazinvoice_vendors`, `eazinvoice_invoices`, `eazinvoice_invoice_items`, `eazinvoice_purchase_orders`, `eazinvoice_purchase_order_items`, `eazinvoice_payments`, `eazinvoice_subscriptions`, `eazinvoice_reports`.

Workspace/compliance: `eazinvoice_business_settings`, `eazinvoice_team_members`, `eazinvoice_approval_requests`, `eazinvoice_api_keys`, `eazinvoice_compliance_rules`, `eazinvoice_compliance_tasks`, `eazinvoice_business_audit_events`.

Accounting/finance: `eazinvoice_ledger_accounts`, `eazinvoice_ledger_transactions`, `eazinvoice_ledger_entries`, `eazinvoice_journal_entries`, `eazinvoice_journal_lines`, `eazinvoice_financial_events`, vendor bills, accounting periods/opening balances/year-end/credit/refund/payment-reversal and tax/compliance tables introduced by later migrations.

Documents/integrity: `eazinvoice_documents`, production integrity checks, RLS helper/policies.

## Relationships and writers/readers

Users own or participate in businesses; business IDs were added progressively to earlier entities. Route handlers call `demo`/`store`/service methods; Postgres adapters sync or read normalized rows depending on environment flags. The document registry links owner/business to related entities and storage keys. Exact live cardinalities, FK enforcement and deployed schema compatibility are runtime/database verification items.

