# Phase 3C.52 — Post-Accounting-Alignment PAY-SETTLE-01B Re-Readiness Gate

**Mode:** Read-only architecture / implementation-readiness audit  
**Baseline:** `49f80b98def61a533084b923c056ba39dd771a44`  
**Decision:** **B — BLOCKED — SETTLEMENT EVIDENCE/TAX AUTHORITY PREREQUISITE REQUIRED**

## PHASE:

Post-3C.51/3C.51A re-readiness for `PAY-SETTLE-01B — Provider Settlement Accounting Authority`.

## BASELINE:

- Branch: `main`
- `HEAD == origin/main == 49f80b98def61a533084b923c056ba39dd771a44`
- Staging index: empty
- Existing Android modification and unrelated/untracked artifacts were left untouched.
- The committed accounting-alignment boundary is present; no implementation change was made by this gate.

## ACCOUNTING AUTHORITY:

**PASS.** The committed shared chart and PostgreSQL alignment now agree on the canonical roles:

- `1100` Accounts Receivable
- `1110` Bank / Payment Clearing
- `2110` Customer Advances
- `2201`/`2202`/`2203` Output CGST/SGST/IGST
- `2211`/`2212`/`2213` Input CGST/SGST/IGST

Historical account identities and posted journals remain authoritative. The earlier runtime/PostgreSQL authority conflict is closed structurally.

## 1110 CLEARING:

**PASS.** Existing receipt-first accounting posts captured customer money to `1110` clearing and Customer Advance/A/R authority. Settlement must later credit `1110` for the gross provider-clearing amount; it must not repeat receipt or allocation accounting.

The current provider-settlement record is evidence-only and remains `accountingStatus: "not_posted"`.

## ACTUAL BANK:

**PARTIAL.** Existing bank accounts are tenant-owned records with explicit ledger-account linkage, and settlement creation rejects cross-business destinations. However, the current settlement persistence accepts both `bank` and `cash` destinations under `destinationBankAccountId`. PAY-SETTLE-01B must make an explicit governed decision whether provider payout posting may target cash; it must not silently treat an arbitrary cash account as a bank payout destination.

Settlement must reject `1110`, disabled/deleted accounts, incompatible ledger accounts, cross-tenant accounts, and ambiguous destination identity.

## PROVIDER FEE:

**BLOCKER.** The canonical chart contains generic `5100` Operating Expense but no explicit provider/gateway-fee role or dedicated settlement-fee authority. PAY-SETTLE-01B must not invent a new code or post fees to an arbitrary expense account without deciding whether the existing governed operating-expense authority is sufficient. The smallest prerequisite is a narrowly scoped fee-expense authority decision, with runtime/PostgreSQL parity and reporting treatment.

## GST:

**BLOCKER.** The canonical input GST accounts exist, but `ProviderSettlement` currently persists only aggregate `feeTaxAmount`. It does not persist authoritative CGST/SGST/IGST split, provider place-of-supply/jurisdiction evidence, tax registration context, or a classification that permits deterministic selection of `2211`, `2212`, or `2213`.

The amount alone cannot distinguish intra-state from inter-state GST. Settlement accounting must therefore either receive and persist sufficient tax evidence first or fail closed when the split/jurisdiction is unknown. No tax account may be guessed from the aggregate amount.

## SETTLEMENT JOURNAL:

The economically correct model, when evidence is complete, is:

```text
Dr actual merchant bank                 net payout
Dr governed provider-fee expense        provider fee
Dr 2211/2212/2213 input GST             recoverable fee GST, by evidence
Cr 1110 Payment / Provider Clearing     gross clearing amount
plus/minus separately evidenced adjustment lines
```

For the example ₹10,000 gross, ₹200 fee, ₹36 GST, ₹9,764 net, the proposed journal is Dr bank ₹9,764, Dr fee expense ₹200, Dr input GST ₹36, Cr 1110 ₹10,000. This is economically valid only after fee authority, GST split/jurisdiction, adjustment classification, and destination authority are settled. It must not be implemented yet.

Customer Advances, A/R, invoice balances, payment allocations, and payment reversals must not change merely because payout settlement occurs.

## EVIDENCE SUFFICIENCY:

**Insufficient for deterministic journal posting.** PAY-SETTLE-01A currently provides useful immutable evidence for provider/business/merchant identity, payout identity, gross, fee, aggregate fee tax, adjustment, net, currency, date, destination, and Payment links. It is sufficient for evidence persistence and replay/conflict checks, but not yet sufficient for accounting posting because:

- fee-tax jurisdiction/split is absent;
- provider fee expense authority is not explicit;
- adjustment semantics are an amount only, not a governed posting classification;
- withholding/TDS/TCS treatment is not distinguished from ordinary adjustments;
- payout correction/chargeback/refund semantics are not separately classified.

Evidence useful only for later bank reconciliation, such as statement reference or bank value date, should remain separate from the journal-posting minimum.

## IDEMPOTENCY:

**Evidence layer PASS; accounting layer not yet implemented.** Provider settlement identity is scoped by provider, business/company, merchant, and provider settlement ID, with immutable fingerprint conflict rejection. Payment links prevent over-linking across settlement evidence.

PAY-SETTLE-01B will still need one authoritative settlement-to-journal identity, atomic status/journal mutation, and restart convergence for journal-committed/status-update-failed cases. Process-local locking is insufficient.

## POSTGRESQL / CONCURRENCY:

**Readiness design required, implementation not authorized.** Posting must use one PostgreSQL transaction that locks the settlement row, verifies migration authority and destination account, validates all linked Payment and arithmetic evidence, creates one journal identity, and transitions `not_posted → posting → posted` or durable `manual_review/failed`.

A unique settlement-to-journal constraint and row/advisory locking must make duplicate requests, worker retries, restarts, and concurrent posting converge without a second journal. A journal committed while the status update fails must be discoverable by identity and marked posted on retry.

## MIGRATION 025:

**Structurally ready, live-unverified.** The committed migration authority now provides the required chart semantics and fail-closed `manual_review` behavior. Settlement posting must explicitly require successful authority state for the tenant. `manual_review` must reject settlement journals; never-run or stale/unverified migration must not be bypassed by bootstrap.

Migration 025 has not been executed against live PostgreSQL because `psql.exe` is unavailable. This is an environmental limitation, but it remains deployment verification rather than the present settlement-evidence blocker.

## BANKING BOUNDARY:

PAY-SETTLE-01B should stop at:

```text
Provider payout evidence
→ settlement accounting journal
→ actual bank ledger debit
```

The later Banking package should handle:

```text
bank statement line
→ payout matching
→ reconciliation state
```

No bank-statement reconciliation, matching UI, or automatic reconciliation belongs in PAY-SETTLE-01B.

## REPORTING:

When implemented correctly:

- Payment Clearing `1110` decreases by the gross settled amount;
- actual bank increases by the net payout;
- provider-fee expense increases P&L by the evidenced fee;
- input GST increases only the evidenced recoverable GST account;
- Trial Balance remains balanced;
- Customer Advances and A/R remain unchanged by settlement;
- Banking reconciliation remains a later operational state, not a substitute for the settlement journal.

## FAILURE MATRIX:

The future implementation must fail closed for duplicate/conflicting payout identity, wrong tenant/merchant/currency, missing or over-linked Payment, Payment already settled elsewhere, gross/link mismatch, missing/disabled/wrong-type bank account, `1110` as destination, invalid fee/GST/adjustment arithmetic, unknown tax jurisdiction, closed period, migration `manual_review`/not-run, journal persistence failure, status persistence failure, and restart after journal commit.

## TESTS:

Executed during this gate:

- Accounting/payment/settlement focused suite: **44/44 passed**
- API/accounting/banking regressions: **175/175 passed**
- `npm run lint`: **PASS**
- `npm run build`: **PASS**
- `npm run db:verify-state`: **PASS**
- `npm run db:verify-reports`: **PASS**
- `git diff --check`: **PASS**

These tests confirm the existing evidence-only settlement boundary and accounting alignment. They do not prove settlement journal posting because that code does not yet exist.

## LIVE POSTGRESQL:

**UNVERIFIED — ENVIRONMENTAL.** `psql.exe` is unavailable, so migration 025 was not applied or mutated during this read-only gate.

## BLOCKERS:

1. No explicit provider/gateway fee expense authority exists beyond generic operating expense.
2. Aggregate `feeTaxAmount` lacks deterministic CGST/SGST/IGST and jurisdiction evidence.
3. Adjustment/withholding semantics are not sufficiently classified for safe journal posting.
4. Destination semantics still allow cash under a field named `destinationBankAccountId`; the payout destination policy must be explicit.

The accounting migration conflict itself is no longer a blocker.

## SELECTED NEXT PACKAGE:

Do not implement PAY-SETTLE-01B yet. Select a narrow settlement evidence/accounting prerequisite that establishes provider-fee account authority, fee-GST split/jurisdiction evidence, adjustment/withholding classification, and destination-bank policy. Then rerun PAY-SETTLE-01B readiness before settlement journal implementation.

## FILES CHANGED:

Only this new report was created:

- `docs/eazinvoice-remediation-blueprint/112-phase-3c52-post-accounting-alignment-pay-settle-01b-rereadiness-gate.md`

No production code, migration, existing report, Android file, or unrelated artifact was modified.

## STAGING / COMMIT / PUSH:

Nothing was staged, committed, or pushed.

## REPORT:

This report is the sole new readiness-gate artifact for Phase 3C.52. It must not be confused with implementation approval or settlement-journal authorization.

## FINAL VERDICT:

**B — BLOCKED — SETTLEMENT EVIDENCE/TAX AUTHORITY PREREQUISITE REQUIRED.**

