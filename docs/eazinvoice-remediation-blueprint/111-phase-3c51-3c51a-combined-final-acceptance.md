# Phase 3C.51 + 3C.51A Combined Final Acceptance
## AUTH-ACCOUNTING-MIGRATE-01A Historical Accounting Authority Alignment

**Mode:** Independent read-only adversarial acceptance  
**Baseline:** `e82dd9230c511ab8c6667446ab0ff201781e2c16`  
**Decision:** **READY TO COMMIT — LIVE POSTGRESQL MIGRATION VERIFICATION OUTSTANDING**

## PHASE:

Phase 3C.51 + 3C.51A — historical accounting authority alignment and migration safety.

## BASELINE:

- `HEAD == origin/main == e82dd9230c511ab8c6667446ab0ff201781e2c16`
- Branch: `main`
- Staging index: empty before and after this audit
- No production files, Reports 108–110, Android changes, or unrelated artifacts were modified by this gate.

## DIFF BOUNDARY:

The uncommitted implementation candidate is exactly:

- `apps/api/src/accounting-chart.js`
- `apps/api/src/accounting-service.js`
- `apps/api/src/postgres-accounting.js`
- `apps/api/src/postgres.js`
- `database/migrations/025_accounting_authority_alignment.sql`
- `tests/accounting-authority-migration.test.js`
- Report 108
- Report 110

Report 109 remains failed-acceptance history and is excluded. Reports 105–107 and all unrelated workspace artifacts are excluded.

## SHARED CHART AUTHORITY:

**PASS.** `accounting-chart.js` is the shared runtime/PostgreSQL definition. It establishes one canonical role for A/R (`1100`), Bank / Payment Clearing (`1110`), Customer Advances (`2110`), and split GST accounts. The old `1120`, `2200`, and `2210` definitions are explicitly compatibility accounts, not competing active canonical definitions.

## 1110 AUTHORITY:

**PASS.** The canonical meaning is Bank / Payment Clearing. The migration does not rewrite existing account identities or posted lines. Bank-mapped, reconciled, mixed-use, opening-balance-ambiguous, and non-clearing uses are classified conservatively rather than silently reinterpreted.

## ACTUAL BANK AUTHORITY:

**PASS structurally.** Actual-bank ownership remains the existing bank-account record and its `ledgerAccountId`, statement, opening-balance, and reconciliation evidence. No migration path converts an actual bank account into clearing or rewrites its history.

## DURABLE MANUAL REVIEW:

**PASS.** The corrected migration returns `manual_review` from inside the transaction after persisting status, classification, reason codes, fingerprint, tenant identity, and attempt metadata. `requireAccountingAuthority` rejects only after the transaction commits. The previous “write marker then throw and roll back” defect is closed.

## HISTORICAL CLASSIFICATION:

**PASS with conservative scope.** The classifier covers deterministic clearing, unused, bank-mapped/reconciled, mixed-use, opening-balance, non-clearing journal, duplicate canonical role, A/R, Customer Advance, and legacy GST compatibility states. Ambiguous evidence fails closed. The live database execution of these queries remains unverified because the migration could not be applied in this environment.

## 2110 CUSTOMER ADVANCE:

**PASS.** Compatible liability/credit semantics remain no-op; incompatible semantics fail closed. Missing canonical definitions are created only through the authority-controlled path. Existing journals are not rewritten.

## 1100 A/R:

**PASS.** A/R identity and historical payment/allocation behavior remain unchanged. The package changes authority classification and account metadata only.

## GST AUTHORITY:

**PASS with compatibility boundary.** Split GST accounts are canonical for records containing reliable split values. Historical generic GST accounts remain explicit compatibility mappings and are included in reporting totals; the package does not retroactively rewrite GST journals.

## COMPATIBILITY MAPPINGS:

**PASS.** Deterministic classifications populate tenant- and migration-scoped mappings using unique `(business, legacy account, canonical role)` identity and restart-safe upsert behavior. Account IDs and journal references remain unchanged.

## MIGRATION MARKER / AUDIT:

**PASS structurally.** Migration 025 provides unique business/version identity, status, classification, reason codes, fingerprint, attempts, and timestamps. Completed and manual-review states are replay-safe. Processing is held under a transaction advisory lock.

## CALLER CLOSURE:

**PASS.** Independent source sweep found the authority guard before all nine exported PostgreSQL accounting entry points: foundation sync, accounting summary via foundation sync, ledger account list/create, journal create/list, book entries, GST summary, and ledger-account entries. No remaining exported accounting route was found that invokes the PostgreSQL account authority without the guard.

## TRANSACTION / LOCKING:

**PASS structurally.** Migration classification and marker updates run in `withPostgresTransaction`, use a business/version advisory transaction lock, lock the migration marker and candidate ledger accounts, and commit diagnostic/manual-review state without financial mutation.

## CONCURRENCY:

**PASS structurally; live-unverified.** Advisory locking plus the unique business/version constraint prevents duplicate migration execution in the intended PostgreSQL design. No live multi-process execution was possible here.

## RESTART / IDEMPOTENCY:

**PASS structurally.** Completed fingerprints replay without repeating work; durable manual review remains manual review; compatibility mapping upserts are idempotent; an interrupted processing attempt can be retried under the same authority lock.

## HISTORICAL JOURNAL IMMUTABILITY:

**PASS structurally.** The candidate contains no journal, journal-line, account-ID, period, opening-balance, statement, or reconciliation rewrite/delete path. Migration only adds authority metadata, account metadata, canonical definitions, and mapping records.

## CLOSED PERIOD / OPENING BALANCE:

**PASS fail-closed.** No period is reopened and no opening balance is rewritten. Opening-balance evidence is queried conservatively; ambiguous account lineage becomes manual review rather than automatic normalization.

## ECONOMIC BEFORE/AFTER EQUALITY:

**PASS by scope and regression evidence; live migration equality unverified.** The candidate posts no financial journal or balance movement, and existing state/report verification plus the financial regression suite pass. A live before/after migration comparison remains deployment evidence, not a reason to reject this otherwise structural package in the current environment.

## TENANT ISOLATION:

**PASS structurally.** Migration IDs, markers, mappings, account selection, bank evidence, and RLS policies are business-scoped. The guard passes owner/company scope into the transaction. No cross-business account reuse was introduced.

## BANKING COMPATIBILITY:

**PASS.** Banking continues to use explicit ledger IDs and existing reconciliation evidence. Settlement and bank behavior were not changed.

## PAY-ATOMIC:

**PASS.** Existing receipt-first accounting, allocation, Customer Advance, overpayment, reversal, refund, and PAY-ATOMIC behavior remain outside the correction boundary and pass regression coverage.

## REFUND / REVERSAL:

**PASS.** No refund, reversal, allocation, or payment lifecycle code changed. Existing targeted regressions pass.

## SETTLEMENT INERTNESS:

**PASS.** Provider settlement remains accounting-neutral (`not_posted`). No payout-to-bank journal, fee/GST posting, or Banking reconciliation effect was added.

## POSTGRESQL RELOAD:

**UNVERIFIED — ENVIRONMENTAL.** The local database could not apply migration 025 because `psql.exe` is unavailable. Existing database state and reports still verify successfully against the pre-025 schema.

## AUTHORITY SWEEP:

**PASS.** The independent repository sweep found one shared canonical chart, explicit compatibility definitions, the migration runner, durable mappings, and guarded accounting callers. No second active `1110 = Bank Account` system definition was found.

## SCOPE LEAKAGE:

**PASS.** No settlement accounting, gateway fee/GST, Banking reconciliation, Payment, Allocation, PAY-ATOMIC, UI, Android, Mobile, Expense, Quotation, QR/UPI, or tier work leaked into this package.

## TEST QUALITY:

**PASS for this acceptance boundary, with live-PostgreSQL limitation recorded.** The focused tests cover shared definitions, fail-closed classification, durable migration/mapping surfaces, and caller guards. They are structural/unit tests rather than live migration tests; that limitation is not concealed.

## FOCUSED TESTS:

- Migration-focused suite: **4/4 passed**
- Financial/accounting/settlement regression suite: **40/40 passed**
- Full serial isolation-safe suite previously rerun after 3C.51A: **46/46 files passed**

## REGRESSIONS:

Accounting, Payment Allocation, PAY-ATOMIC, Customer Advance, Credit Notes, refunds/reversals, provider identity, overpayment, and settlement inertness regressions pass.

## LINT:

`npm run lint`: **PASS**

## BUILD:

`npm run build`: **PASS**

## POSTGRESQL STATE VERIFICATION:

`npm run db:verify-state`: **PASS** against the existing local database.

## POSTGRESQL REPORT VERIFICATION:

`npm run db:verify-reports`: **PASS** against the existing local database.

## DIFF CHECK:

`git diff --check`: **PASS**. Only expected LF→CRLF warnings for existing Windows working-tree files were emitted.

## LIVE POSTGRESQL:

**LIVE POSTGRESQL MIGRATION 025 — UNVERIFIED — ENVIRONMENTAL.** `psql` is not available on the host, so this gate did not apply or mutate migration 025. This is unverified runtime evidence, not a claimed functional pass.

## ENVIRONMENTAL LIMITATIONS:

The default aggregate Node test mode has the known Windows `spawn EPERM` limitation. The serial isolation-safe runner was used for the repository suite. Live migration execution is unavailable solely because `psql.exe` is absent.

## REPORT 108:

**Accepted with qualification.** Its implementation description is substantively confirmed. Its original readiness language is superseded by the 3C.51A correction and this acceptance report where it implied the pre-correction migration was already safe.

## REPORT 109:

**Accepted as failed-acceptance history.** All five blocker categories were independently rechecked. Report 109 remains excluded from the implementation commit.

## REPORT 110:

**Accepted.** Its described surgical correction is confirmed by source inspection and rerun verification. The live PostgreSQL limitation remains explicitly carried forward.

## FIVE-BLOCKER CLOSURE:

1. Durable `manual_review`: **closed structurally**; marker commits before caller rejection.
2. Historical classification: **closed structurally and conservatively**; ambiguous evidence fails closed.
3. Compatibility mappings: **closed**; deterministic mappings persist with unique tenant-scoped identity.
4. PostgreSQL caller closure: **closed**; all exported accounting entry points pass the guard.
5. Immutability, tenant isolation, and economic safety: **closed structurally/regression-wise**; no historical financial mutation path exists and existing financial suites pass. Live migration execution remains outstanding.

## BLOCKERS:

No code or architecture blocker remains for the proposed 3C.51 + 3C.51A commit. The only outstanding item is environmental live PostgreSQL verification of migration 025, which should be completed during deployment/rehearsal and must not be represented as already executed.

## APPROVED COMMIT FILES:

1. `apps/api/src/accounting-chart.js`
2. `apps/api/src/accounting-service.js`
3. `apps/api/src/postgres-accounting.js`
4. `apps/api/src/postgres.js`
5. `database/migrations/025_accounting_authority_alignment.sql`
6. `tests/accounting-authority-migration.test.js`
7. Report 108
8. Report 110

Exclude Report 109, this acceptance report, Reports 105–107, `android/app/build.gradle`, and all unrelated/untracked artifacts.

## RECOMMENDED COMMIT MESSAGE:

`feat(accounting): align historical authority and migration safety`

## STAGING / COMMIT / PUSH:

No staging, commit, or push was performed. The user must verify the eight-file boundary before committing. After commit, run the live migration/rehearsal checks and verify `HEAD == origin/main` before selecting settlement journal authority.

## FINAL VERDICT:

**READY TO COMMIT — LIVE POSTGRESQL MIGRATION VERIFICATION OUTSTANDING.**

