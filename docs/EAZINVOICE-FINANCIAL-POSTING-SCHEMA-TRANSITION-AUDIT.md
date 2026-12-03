# Financial Posting Historical-to-Target Schema Transition Audit

Status: source-only, candidate target preparation; no SQL was executed.

| Stage | Incoming schema | Artifact/evidence | Transition | Resulting target | Fixture stage |
|---|---|---|---|---|---|
| Historical accounting | migrations 008, 009 | `database/migrations/008_accounting_foundation.sql:3-83`; `009_accounting_journals_and_books.sql` | Creates ledger accounts, transactions, entries, journals and lines with nullable company scope | Business-era accounting tables | Baseline only |
| Historical business identity | migration 012 | `database/migrations/012_canonical_business_identity.sql:3-18` | Establishes `eazinvoice_businesses`; adds business columns | Parent-business identity | Baseline only |
| Historical financial events | migration 013 | `database/migrations/013_financial_events_accounting_posting.sql:3-25` | Creates events with `business_id`, nullable `journal_id`, and business/idempotency uniqueness | Business-scoped event history | Historical evidence |
| Financial persistence normalization | migration 023 | `database/migrations/023_transactional_financial_persistence.sql:7-83` | Adds event record and journal totals; adds historical indexes/checks | Normalized business-era persistence | Baseline boundary |
| Company entity | candidate canonical schema | `database/design/option-b-corrected-track/implementation/canonical-company-schema-CANDIDATE-NOT-APPROVED.sql:3-27` | Adds `eazinvoice_companies(id,business_id)` and parent-pair uniqueness | Distinct company under business | Prerequisite |
| Ownership preparation | A3 Unit01 | `.../group-a3-01-resource-ownership-preparation-CANDIDATE-NOT-APPROVED.sql:4-25` | Adds candidate `financial_events.company_id`; adds company and company/business FKs to financial resources | Company-owned financial rows | Before A3 fixture |
| Unique targets | A3 Unit02 | `.../group-a3-02-composite-unique-targets-CANDIDATE-NOT-APPROVED.sql:9-18` | Defines company-scoped idempotency and reciprocal unique targets | FK-compatible target identities | Before Unit03 |
| Relationships/enforcement | A3 Unit03 | `.../group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql:15-62` | Adds same-company FKs, deferred reciprocal FKs and posted-event constraint triggers | Exact reciprocal event/journal contract | Fixture target stage |
| Audit/reconciliation | A3 Unit04 | `.../group-a3-04-historical-financial-integrity-audit-CANDIDATE-NOT-APPROVED.sql` | Read-only ownership, lineage, source and divergence audits | Pre-validation evidence | Before Unit05/06 |
| Dependency reconciliation | A3 Unit05 | `.../group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql` | Catalog-only restrictive checks; no removal | Verified catalog prerequisites | Before validation |
| Validation | A3 Unit06 | `.../group-a3-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql` | Candidate validation statements and post-validation checks | Validated target constraints | After audit/reconciliation |
| Mandatory ownership/immutability | A3 Units07–08 | corresponding candidate SQL | Final ownership and immutable identity controls | Target enforcement | After Unit06 |

## Key conclusion

The earlier blocker was misclassified. Historical migration 013 lacks `company_id`, but A3 Unit01 explicitly introduces it as part of the candidate transition. Therefore the fixture is not blocked merely by migration 013. The operational writer remains incompatible: `apps/api/src/postgres-financial-sync.js:216-243` inserts financial events without `company_id` and uses replacement-style persistence at lines 50-60 and 158-243. That is a Checkpoint 2 operational dependency, not a reason to omit the candidate fixture.

## Remaining prerequisites

The fixture requires the candidate schema through Unit03, exact reciprocal unique targets, company/business ownership FKs, and the candidate trigger identities. Unit04/05/06 audits must precede any operational activation. Live PostgreSQL compilation, catalog compatibility, concurrency and RLS remain unverified.
