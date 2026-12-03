// Scenario register only. No database client, SQL executor, or connection entry point.
export const batchA2AcceptanceCandidates = Object.freeze([
  'historical_tables_and_types', 'company_business_compatibility',
  'vendor_bill_vendor_same_company', 'credit_note_invoice_customer_same_company',
  'vendor_credit_bill_vendor_same_company', 'payment_reversal_original_payment',
  'vendor_payment_reversal_relationships', 'customer_refund_relationships',
  'vendor_refund_relationships', 'candidate_reservation_payment_allocation',
  'candidate_allocation_reversal_payment_invoice', 'candidate_refund_event_dependencies',
  'cross_company_reference_rejection', 'nullable_optional_reference_acceptance',
  'duplicate_idempotency_rejection', 'historical_audit_zero_blockers',
  'deferred_batch_a3_dependencies_block_activation', 'rollback_and_no_auto_repair'
]);
