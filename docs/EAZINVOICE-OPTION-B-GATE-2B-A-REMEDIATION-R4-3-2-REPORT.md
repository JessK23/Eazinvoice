# Gate 2B-A Remediation R4.3.2 — System-Wide RLS Candidate Reconciliation

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R4_3_2_PARTIAL`

## Implemented candidate coverage

`complete-rls-policy-candidates-CANDIDATE-NOT-APPROVED.sql` provides coordinated representative replacements for source-proven payment allocations and R3 KYC submissions. It enables and forces RLS, drops named legacy policies for those tables, defines explicit SELECT/INSERT/UPDATE/DELETE behavior where supported, uses transaction-bound predicates, prohibits deletes for allocations, and exposes a catalog snapshot view for later verification.

## Source findings and blocker

The baseline financial tables do not consistently have verified `company_id` columns or composite ownership constraints. Applying company predicates to invoices, payments, journals, vendors and related tables without those prerequisites would create uncompilable or semantically unsafe SQL. Historical policies in migrations 032 and 042 also use business/raw-GUC semantics and cannot be safely replaced wholesale without a table-by-table ownership and activation reconciliation.

Therefore complete system-wide RLS and legacy-policy replacement remain incomplete. This is an internal R4.3.2 gap, not merely live verification. R4.3.3 role architecture and R4.4 specialized wrappers remain separate dependencies.

## Evidence classification

The new tests structurally verify candidate policy coverage, predicate choice, policy replacement statements, hashes and migration exclusion. They do not prove PostgreSQL policy compilation, permissive/restrictive combination behavior, FORCE RLS against owners, effective privileges or concurrency.

## Status

R2.3 remains PARTIAL; R3 and R4.2.1 remain offline-complete classifications. No database, role, grant, policy or service was changed. Stage 3 remains NO-GO.
