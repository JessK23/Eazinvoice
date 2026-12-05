// Fixed DEP-01 contract for the deployed application line. Expected values are
// source-backed from migrations 001-025, 026, 032-042 and the PostgreSQL adapters.
// This module must not be populated from observed catalog values.
export const RENDER_COMPATIBILITY_CONTRACT = Object.freeze({
  tables: Object.freeze([
    'eazinvoice_migrations','eazinvoice_users','eazinvoice_businesses','eazinvoice_business_profiles',
    'eazinvoice_customers','eazinvoice_invoices','eazinvoice_invoice_items','eazinvoice_payments',
    'eazinvoice_payment_allocations','eazinvoice_purchase_orders','eazinvoice_purchase_order_items',
    'eazinvoice_subscriptions','eazinvoice_team_members','eazinvoice_business_settings',
    'eazinvoice_ledger_accounts','eazinvoice_ledger_transactions','eazinvoice_ledger_entries',
    'eazinvoice_journal_entries','eazinvoice_journal_lines','eazinvoice_financial_events',
    'eazinvoice_accounting_periods','eazinvoice_vendor_bills','eazinvoice_documents',
    'eazinvoice_accounting_authority_migrations','eazinvoice_accounting_authority_mappings',
  ]),
  columns: Object.freeze({
    eazinvoice_migrations: Object.freeze({ migration_name: Object.freeze({ type: 'text', nullable: false }) }),
    eazinvoice_users: Object.freeze({ id: Object.freeze({ type: 'text', nullable: false }) }),
    eazinvoice_businesses: Object.freeze({ id: Object.freeze({ type: 'text', nullable: false }) }),
    eazinvoice_business_profiles: Object.freeze({ id: Object.freeze({ type: 'text', nullable: false }), owner_user_id: Object.freeze({ type: 'text', nullable: false }) }),
    eazinvoice_customers: Object.freeze({ id: Object.freeze({ type: 'text', nullable: false }), company_id: Object.freeze({ type: 'text', nullable: false }) }),
    eazinvoice_invoices: Object.freeze({ id: Object.freeze({ type: 'text', nullable: false }), company_id: Object.freeze({ type: 'text', nullable: false }) }),
    eazinvoice_payments: Object.freeze({ id: Object.freeze({ type: 'text', nullable: false }), business_id: Object.freeze({ type: 'text', nullable: false }) }),
    eazinvoice_payment_allocations: Object.freeze({ id: Object.freeze({ type: 'text', nullable: false }), business_id: Object.freeze({ type: 'text', nullable: false }) }),
    eazinvoice_documents: Object.freeze({ id: Object.freeze({ type: 'text', nullable: false }), business_id: Object.freeze({ type: 'text', nullable: false }) }),
  }),
  roles: Object.freeze(['eazinvoice_startup_read','eazinvoice_tenant_runtime','eazinvoice_global_state_service']),
  requiredMigrations: Object.freeze(['025_accounting_authority_alignment']),
  rlsTables: Object.freeze([
    'eazinvoice_business_profiles','eazinvoice_customers','eazinvoice_invoices','eazinvoice_payments',
    'eazinvoice_payment_allocations','eazinvoice_purchase_orders','eazinvoice_subscriptions',
    'eazinvoice_team_members','eazinvoice_ledger_accounts','eazinvoice_ledger_transactions',
    'eazinvoice_ledger_entries','eazinvoice_journal_entries','eazinvoice_journal_lines',
    'eazinvoice_financial_events','eazinvoice_accounting_periods','eazinvoice_documents',
  ]),
});
