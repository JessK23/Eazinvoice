# PHASE: 3C.59 + 3C.59A + 3C.59B + 3C.59C

## BASELINE:

`b173acb395af4fffd9840beedc53768408013b15` (`HEAD == origin/main`, `main`).

## DIFF BOUNDARY:

The cumulative uncommitted implementation is limited to:

- `apps/api/src/accounting-service.js`
- `apps/api/src/store.js`
- `apps/api/src/postgres-accounting.js`
- `apps/api/src/index.js`
- `tests/provider-settlement-accounting.test.js`

The implementation evidence is Reports 122, 124, 126, and 128. Reports 123, 125, 127, and this Report 129 are acceptance evidence and are excluded from the implementation commit. No Android, UI, Banking reconciliation, GST, TDS, FX, Razorpay API, PAY-ATOMIC, Payment, Allocation, or unrelated files are part of this package.

## SUPPORTED SETTLEMENT CLASS:

Only evidence-verified, same-currency, zero-tax, no-withholding, no-unsupported-adjustment settlements with valid captured Payment linkage, available clearing, current Migration 025 authority, canonical 1110 and 5300 authorities, a genuine destination bank, and an open accounting period may post.

## JOURNAL ECONOMICS:

The supported journal is exactly `Dr actual bank (net) + Dr 5300 (fee) + Cr 1110 (gross)`, with `net + fee = gross`. It does not mutate A/R, Customer Advance, Invoice, Payment, Allocation, PaymentRequest, or GST authorities.

## 1110 AUTHORITY:

Posting requires one active, tenant-owned account code 1110 with canonical `bank_clearing` role, Asset type, Debit normal balance, and no ambiguity. The implementation does not recreate, reinterpret, or repair an invalid account.

## DESTINATION BANK AUTHORITY:

The Bank record must belong to the same business, be active and typed as a bank, resolve through `ledgerAccountId`, and resolve to an active same-tenant ledger recognized as a genuine bank ledger with Asset/Debit semantics and bank account type. 1110, 5300, 1100, 2110, clearing, system, cash, invalid, deleted, inactive, cross-tenant, and currency-mismatched destinations are rejected by the authoritative Store path.

## 5300 AUTHORITY:

The provider-fee resolver requires one active, tenant-owned canonical provider-fee account with role `provider_fee_expense`, Expense type, and Debit normal balance. Missing, duplicate, inactive, deleted, or incompatible authority fails closed.

## MIGRATION 025:

Migration 025 is mandatory inside the PostgreSQL mutation boundary. The locked durable row must match the tenant and migration version, be completed, and carry the current canonical chart fingerprint. Missing, stale, processing, manual-review, wrong-tenant, or conflicting authority produces no economic mutation.

## CHART FINGERPRINT:

`requireCompletedAccountingAuthority` compares the persisted fingerprint to the current `chartFingerprint()` while holding the migration row lock.

## CLEARING AVAILABILITY:

Raw captured status is insufficient. Each linked Payment is checked for captured identity and effective available clearing after authoritative reductions and prior posted settlement consumption.

## REFUND HANDLING:

Completed/processed refunds reduce available clearing only when their authoritative financial event or journal is posted. Missing or non-posted authority fails closed rather than silently reducing or restoring capacity.

## REVERSAL HANDLING:

The same rule applies to completed/posted reversals. They reduce availability only when their financial authority is posted.

## REFUND/REVERSAL LINEAGE:

Reductions are keyed by authoritative event/journal identity. Shared refund/reversal identity is counted once; distinct identities count independently; missing identity, inconsistent amount, or over-reduction fails closed. No remaining accepted path blindly double-counts one economic reduction.

## PARTIAL REDUCTIONS:

Minor-unit arithmetic is used. A partial refund/reversal reduces only its recorded amount, and an amount exceeding captured value is inconsistent rather than clamped.

## PRIOR SETTLEMENT CONSUMPTION:

Previously posted settlement payment links reduce effective availability, preventing reuse of the same clearing value.

## TRANSACTION AUTHORITY:

The PostgreSQL `mutateState` path supplies the transaction client to the Store operation. Migration authority, eligibility, lineage, account semantics, period validation, journal identity, and settlement status are evaluated before returning the committed state. Journal and status changes are returned as one authoritative mutation.

## CONCURRENCY:

The transaction path is structurally protected by the existing PostgreSQL authoritative mutation/locking boundary and the durable financial-event identity. Live multi-process PostgreSQL execution was not performed.

## IDEMPOTENCY:

Provider/business/merchant/provider-settlement/action identity is represented by one financial-event key. A posted retry is rediscovered before fresh eligibility checks and returns the existing journal; it does not create a second journal.

## CRASH / RETRY:

Rollback leaves no settlement status or journal mutation, and a response-loss retry can rediscover the posted event. Live crash testing was not performed.

## CLOSED PERIOD:

The existing `validateAccountingPosting` period authority is reached before the settlement journal is created; closed-period rejection is ledger-inert.

## UNSUPPORTED CLASS INERTNESS:

Nonzero GST/tax, withholding, adjustments, FX/currency mismatch, incomplete evidence, invalid migration, ambiguous lineage, insufficient clearing, invalid 1110/5300, invalid destination, and invalid accounting period are rejected without posting.

## ACCOUNTING STATUS:

Only successful simple posting transitions `accountingStatus` to `posted` and records the accounting journal/event identity. Unsupported or failed attempts remain unposted.

## REPORTING INVARIANTS:

For a valid settlement, 1110 decreases by gross, actual bank increases by net, and 5300 increases by fee. A/R, Customer Advance, Invoice, Payment, Allocation, and PaymentRequest economics remain unchanged.

## BANKING INERTNESS:

The package posts the actual bank ledger only. It does not import statements, create statement lines, create reconciliation matches, or mark Banking reconciled.

## TENANT ISOLATION:

Business, Payment, ProviderSettlement, Bank, ledger accounts, migration authority, and provider linkage are checked against the same business. Cross-tenant candidates fail closed.

## SECURITY:

Callers cannot override settlement economics, journal accounts, migration state, chart fingerprint, lineage, financial identity, or posted status. The Store performs the authoritative checks and the lower-level journal authority receives resolved accounts rather than caller-selected accounts.

## CALLER / BYPASS SWEEP:

Repository inspection found the public settlement creation/posting path routes through the Store authority and PostgreSQL mutation wrapper. No alternate production route was found that can post the simple settlement journal while bypassing migration, clearing, fee, destination, lineage, or period checks.

## HISTORICAL SAFETY:

The implementation adds new settlement evidence/posting behavior without rewriting historical journals, account identities, opening balances, periods, or legacy refund/reversal records. Invalid authority is rejected rather than automatically repaired.

## TEST QUALITY:

The focused tests cover migration failure modes, idempotent retry, simple journal economics, tax inertness, prior settlement consumption, completed reversal, shared and distinct refund/reversal lineage, ambiguous lineage, over-reduction, and invalid 1110/destination semantics. Some live-provider/live-PostgreSQL scenarios remain operational verification rather than local test passes.

## FOCUSED TESTS:

12 passed, 0 failed in `tests/provider-settlement-accounting.test.js`.

## REGRESSIONS:

94 passed, 0 failed in the serial regression set covering settlement accounting/evidence, provider-fee authority, accounting migration/ownership, Customer Advance, Payment Allocation, PAY-ATOMIC, provider identity/recovery, Banking exposure, and reporting authority.

## LINT:

PASS — `npm run lint`.

## BUILD:

PASS — `npm run build`.

## POSTGRESQL STATE VERIFICATION:

PASS — `npm run db:verify-state`.

## POSTGRESQL REPORT VERIFICATION:

PASS — `npm run db:verify-reports`.

## DIFF CHECK:

PASS — `git diff --check` (only expected line-ending warnings were emitted).

## LIVE POSTGRESQL:

LIVE POSTGRESQL VERIFICATION OUTSTANDING

## LIVE POSTGRESQL CONCURRENCY:

LIVE POSTGRESQL CONCURRENCY VERIFICATION OUTSTANDING

## LIVE RAZORPAY:

LIVE RAZORPAY VERIFICATION OUTSTANDING

## REPORT 123 BLOCKER 1:

Closed. Migration 025 validation is mandatory, transactional, tenant-specific, version-specific, status-specific, and fingerprint-specific.

## REPORT 123 BLOCKER 2:

Closed. Effective clearing accounts for posted settlement consumption and authoritative completed reductions rather than raw captured status alone.

## REPORT 125 BLOCKER:

Closed. Refund/reversal economic identity is deduplicated, distinct reductions remain distinct, ambiguous lineage fails closed, and over-reduction is not clamped.

## REPORT 127 BLOCKER 1:

Closed. 1110 now requires canonical bank-clearing role, Asset/Debit semantics, active status, unique tenant ownership, and current accounting authority.

## REPORT 127 BLOCKER 2:

Closed. Destination requires a real tenant Bank-to-ledger mapping and genuine bank-ledger semantics; arbitrary Asset/Debit accounts and prohibited system/clearing accounts are rejected.

## SCOPE LEAKAGE:

No implementation scope leakage found. Android modification and unrelated/untracked workspace artifacts remain outside the candidate boundary.

## BLOCKERS:

No material blocker for the intentionally supported simple settlement class. Live PostgreSQL, live PostgreSQL concurrency, and live Razorpay evidence remain explicitly outstanding operational verification, not functional acceptance failures.

## APPROVED COMMIT FILES:

- `apps/api/src/accounting-service.js`
- `apps/api/src/store.js`
- `apps/api/src/postgres-accounting.js`
- `apps/api/src/index.js`
- `tests/provider-settlement-accounting.test.js`
- `docs/eazinvoice-remediation-blueprint/122-phase-3c59-pay-settle-01b-narrow-settlement-journal-authority-completion-report.md`
- `docs/eazinvoice-remediation-blueprint/124-phase-3c59a-settlement-journal-authority-final-acceptance-correction-report.md`
- `docs/eazinvoice-remediation-blueprint/126-phase-3c59b-settlement-clearing-reduction-lineage-correction-report.md`
- `docs/eazinvoice-remediation-blueprint/128-phase-3c59c-settlement-account-semantic-authority-correction-report.md`

Explicitly excluded: Reports 123, 125, 127, and 129; Android; and all unrelated workspace artifacts.

## STAGING / COMMIT / PUSH:

Not performed. This acceptance was read-only with respect to implementation history and repository staging.

## FINAL VERDICT:

**PHASE 3C.59 + 3C.59A + 3C.59B + 3C.59C**

**COMBINED FINAL ACCEPTANCE — READY TO COMMIT**
