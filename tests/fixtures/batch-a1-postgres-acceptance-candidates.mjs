// Non-executable-by-default acceptance candidates. No client, connection string,
// SQL executor, or process entry point is present in this fixture module.
export const batchA1AcceptanceCandidates = Object.freeze([
  'compile_units_against_baseline_025', 'catalog_eight_resources_and_types',
  'verify_eight_canonical_company_business_fks', 'verify_eight_financial_fks',
  'verify_six_unique_targets', 'verify_five_duplicate_predicate_pairs',
  'verify_historical_constraint_and_index_dependencies', 'verify_sixteen_validated_constraints',
  'verify_sixteen_nonnull_ownership_columns', 'verify_eight_immutability_triggers',
  'read_only_historical_audits_zero_blockers', 'same_company_relationship_accepts',
  'cross_company_relationship_rejects', 'invalid_company_rejects', 'missing_parent_rejects',
  'nullable_optional_reference_accepts', 'duplicate_rejects', 'ownership_mutation_rejects',
  'rollback_and_failed_activation_are_safe'
]);
