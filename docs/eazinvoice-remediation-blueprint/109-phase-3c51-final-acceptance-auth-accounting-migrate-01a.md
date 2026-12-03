# Phase 3C.51 Final Acceptance — AUTH-ACCOUNTING-MIGRATE-01A
## Historical Accounting Authority Alignment and Migration

**Mode:** Independent read-only adversarial acceptance  
**Baseline:** `e82dd9230c511ab8c6667446ab0ff201781e2c16`  
**Decision:** **CORRECTION REQUIRED**

## BASELINE

- `HEAD == origin/main == e82dd9230c511ab8c6667446ab0ff201781e2c16`
- Branch: `main`
- Staging index: empty
- Android and unrelated/untracked artifacts: untouched
- No production files, Report 108, or candidate files were modified by this gate

## DIFF BOUNDARY

The actual uncommitted 3C.51 candidate consists of:

- `apps/api/src/accounting-chart.js`
- `apps/api/src/accounting-service.js`
- `apps/api/src/postgres-accounting.js`
- `apps/api/src/postgres.js`
- `database/migrations/025_accounting_authority_alignment.sql`
- `tests/accounting-authority-migration.test.js`
- Report 108

Reports 105–107 are pre-existing documentation and are not approved for any commit.

## SHARED CHART AUTHORITY

**Pass, with qualification.** `accounting-chart.js` is a genuine shared runtime/PostgreSQL definition for `1100`, `1110`, `2110`, and split GST accounts. The runtime accounting service consumes it, and PostgreSQL bootstrap consumes it.

The remaining `1120`, `2200`, and `2210` definitions are explicitly labelled compatibility accounts. They are not an active `1110 = Bank Account` definition.

## 1110 AUTHORITY

**Pass structurally.** The active canonical definition is Payment / Provider Clearing. PAY-ATOMIC, reversal/refund accounting, runtime reporting, and Banking continue to use clearing semantics. PostgreSQL's former default `1110 = Bank Account` definition was removed.

## ACTUAL BANK AUTHORITY

**Pass for preservation, incomplete for migration proof.** Existing bank accounts remain explicit records mapped through `ledgerAccountId`; the migration does not rewrite bank mappings, statements, reconciliation matches, opening balances, or journals.

However, there is no executable acceptance coverage for a genuine-bank legacy `1110` or a reconciled-bank `1110` proving the complete migration outcome. The current implementation stops only after its limited classifier detects some bank evidence.

## 1110 LEGACY CLASSIFICATION

**Partial pass.** The pure classifier handles clearing, unused, bank-mapped, reconciled, opening-balance, mixed-use, duplicate, and non-clearing-journal signals. Mixed/ambiguous states fail closed in the classifier.

Material limitation: the database migration path does not actually inspect opening-balance rows, duplicate candidates, GST collisions, or every historical journal source required by Report 107. It only classifies existing `1100`, `1110`, and `2110` rows using a limited journal/bank query.

## 2110 CUSTOMER ADVANCE

**Partial pass.** Canonical definitions and missing-account bootstrap exist, and incompatible semantic shapes are classifiable. Duplicate detection and historical alternative Customer Advance identities are not fully implemented in the database migration path.

## 1100 A/R

**Pass for non-redesign.** Existing A/R identity and payment/allocation behavior remain unchanged. The migration does not rewrite A/R journals or balances.

## GST AUTHORITY

**Partial pass.** Split GST accounts are canonical for records with reliable split amounts. Historical generic GST remains compatibility-only and is not retroactively split. The remaining generic fallback is explicit, but migration does not classify/persist all generic/split/collision states required by Report 107.

## MIGRATION 025

**Schema pass; lifecycle safety incomplete.** Migration 025 adds tenant-scoped migration and mapping tables, uniqueness, timestamps, fingerprints, and RLS.

The critical defect is in the runtime lifecycle: `migrateAccountingAuthority` writes `manual_review`, then throws inside the surrounding transaction. The transaction rolls back, erasing the very durable manual-review marker that is required to prevent unsafe completion. An ambiguous migration can therefore fail without retaining durable diagnostic state.

The mapping table is also created but not populated by the implemented migration path.

## MIGRATION MARKER / AUDIT

**Correction required.** Completed markers can persist on successful paths, but manual-review markers are not durable after the thrown transaction rolls back. The implementation does not yet persist the complete classification/audit result for every required legacy case.

## TRANSACTION / LOCKING

**Partial pass.** The migration uses PostgreSQL transaction scope and an advisory transaction lock keyed by business/version. No process-local financial lock is used.

The transaction boundary must be revised so an intentional `manual_review` result commits its diagnostic marker while performing no financial mutation, then rejects completion outside that transaction.

## CONCURRENCY

**Structurally plausible, live-unverified.** The advisory lock and unique `(business_id, migration_version)` constraint are appropriate. No live multi-process execution was possible in this environment.

## RESTART / IDEMPOTENCY

**Partial pass.** Successful completed fingerprints can replay safely. Ambiguous/manual-review restart behavior is not safe because the marker is rolled back. Other migration cases are not fully implemented or tested.

## HISTORICAL JOURNAL IMMUTABILITY

**Structural pass; executable coverage insufficient.** The implementation contains no journal rewrite/delete path. The focused tests do not capture and compare journal IDs, line IDs, account IDs, dates, currencies, debit/credit values, posting states, and period identity before and after a real migration.

This is currently a coverage limitation for deterministic cases, but it becomes a blocker when combined with the incomplete database classifier because the claimed migration invariant is not yet demonstrated end-to-end.

## CLOSED PERIODS

No period reopening or migration journal posting was found. **Pass structurally.**

## OPENING BALANCES

**Correction required.** Opening-balance involvement is represented in the pure classifier interface but is not actually queried by the PostgreSQL migration implementation. A legacy account with opening-balance evidence can therefore avoid the required manual-review decision.

## REPORTING INVARIANTS

Existing PostgreSQL state/report verification passes, and all focused financial regressions pass. A before/after migration equality test for Trial Balance, Balance Sheet, P&L, A/R, Customer Advances, GST, bank balances, and reconciliation history was not executed because migration 025 was not applied locally.

## BANKING COMPATIBILITY

**Pass structurally.** Banking continues to use explicit ledger IDs and no reconciliation code changed. Settlement evidence remains separate.

## PAY-ATOMIC

**Pass.** Existing receipt-first and allocation economics remain intact. Focused tests cover exact, partial, overpayment, second genuine payment, late capture, and completion behavior.

## REFUND / REVERSAL

**Pass in regression coverage.** Customer Advance refund/reversal and allocation-reversal tests pass; no historical rewrite path was introduced.

## SETTLEMENT INERTNESS

**Pass.** Provider settlement tests pass with `accountingStatus: "not_posted"`; no settlement journal, fee, GST, bank, or reconciliation effect was added.

## TENANT ISOLATION

**Partial pass.** SQL tables have business-scoped uniqueness and RLS. The migration queries mix `owner_user_id` and `company_id`/`business_id` assumptions, and there is no executable cross-tenant migration test. This requires focused correction/coverage before acceptance.

## POSTGRESQL RELOAD

**LIVE POSTGRESQL UNVERIFIED — ENVIRONMENTAL.** `npm run db:migrate` could not run because `psql.exe` is unavailable. Existing state and report verification passed against the pre-existing schema, but migration 025 was not live-applied.

## CALLER / MUTATION SWEEP

The active `1110 = Bank Account` default was removed. Dynamic `Bank Account` display labels in Store are not contradictory system definitions. Generic `2200`/`2210` use is explicitly compatibility-oriented, but PostgreSQL accounting entry points other than `syncAccountingFoundation` still call `ensureDefaultAccounts` directly and do not run the migration authority. This means the migration is not yet a repository-wide prerequisite for every PostgreSQL accounting consumer.

## SCOPE LEAKAGE

No settlement journal, payout-to-bank, fee/GST settlement, Banking auto-reconciliation, Payment, Allocation, Invoice, A/R, UI, Android, Mobile, Expense, Quotation, Eazy, QR/UPI, or tier redesign was found.

## TEST QUALITY

The new migration tests prove the shared definitions and pure classifier behavior, but do not prove:

- historical journal immutability;
- durable manual-review persistence;
- migration idempotency against PostgreSQL;
- tenant isolation in the migration path;
- opening-balance and duplicate/collision database classification;
- reporting equality before/after migration;
- concurrent migration execution.

These are material coverage gaps because the implementation claims a production migration authority.

## FOCUSED TESTS

- Migration tests: **3/3 passed**
- Full serial isolation-safe suite: **46/46 files passed**

## REGRESSIONS

Accounting, Payment Allocation, PAY-ATOMIC, refunds/reversals, Credit Notes, overpayment, provider identity, and provider-settlement inertness regressions passed.

## LINT

`npm run lint`: PASS

## BUILD

`npm run build`: PASS

## POSTGRESQL STATE VERIFICATION

`npm run db:verify-state`: PASS against the existing local database.

## POSTGRESQL REPORT VERIFICATION

`npm run db:verify-reports`: PASS against the existing local database.

## DIFF CHECK

`git diff --check`: PASS; only pre-existing CRLF warnings were emitted.

## LIVE POSTGRESQL

Migration 025 was not applied or executed live because `psql.exe` is unavailable. This remains environmental, but it prevents live confirmation of the new migration tables and transaction behavior.

## REPORT 108

**PARTIALLY ACCURATE.**

Report 108 accurately describes the shared chart correction, clearing semantics, non-redesign boundaries, test results, and settlement inertness. It overstates migration completeness by claiming durable fail-closed manual-review behavior, full historical classification, and migration readiness that the current transaction/lifecycle implementation does not establish.

## BLOCKERS

1. Manual-review marker is rolled back when the migration throws.
2. Opening-balance, duplicate, GST-collision, and full historical classification are not implemented in the PostgreSQL migration path.
3. Compatibility mapping records are defined but not populated.
4. Migration authority is only invoked from `syncAccountingFoundation`, not every PostgreSQL accounting entry point.
5. Live migration 025 and end-to-end historical/report equality remain unverified.

## ACCEPTANCE CHECKLIST

| Area | Result |
|---|---|
| Shared chart | Pass |
| 1110 canonical semantics | Pass structurally |
| Actual-bank preservation | Partial |
| 1110 classification | Partial |
| 2110 handling | Partial |
| A/R preservation | Pass |
| GST compatibility | Partial |
| Migration 025 schema | Pass structurally |
| Durable manual review | Fail |
| Transaction/concurrency | Partial |
| Historical immutability | Structural only |
| Reporting equality | Unverified for migration |
| PAY-ATOMIC/refunds | Pass |
| Settlement inertness | Pass |
| Tenant isolation | Partial |
| Scope control | Pass |

## APPROVED COMMIT FILES

**None.** The candidate must remain uncommitted.

## RECOMMENDED CORRECTION

Create a surgical `3C.51A / AUTH-ACCOUNTING-MIGRATE-01A-CORR` package that:

1. commits manual-review outcomes durably without committing any financial mutation;
2. queries opening balances, duplicate/collision states, GST compatibility, reconciliation evidence, and historical journal sources before completion;
3. populates compatibility mappings deterministically;
4. ensures every PostgreSQL accounting entry point passes through the authority/migration guard;
5. adds executable journal-immutability, tenant, idempotency, and economic-equality coverage;
6. preserves the shared chart and all Payment/Settlement boundaries.

Do not redesign settlement, Payment, Allocation, PAY-ATOMIC, or Banking.

## STAGING / COMMIT / PUSH

Nothing was staged, committed, or pushed.

## FINAL VERDICT

**PHASE 3C.51 FINAL ACCEPTANCE — CORRECTION REQUIRED.**

The accounting chart correction is sound, but the historical migration authority is not yet safe to commit. Settlement accounting must wait for the surgical correction and a second independent acceptance.
