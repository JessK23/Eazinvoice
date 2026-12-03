# Phase 3C.48 — PAY-SETTLE-01B Settlement Accounting Authority Readiness Gate

**Mode:** Read-only architecture/readiness gate  
**Baseline:** `e82dd9230c511ab8c6667446ab0ff201781e2c16`  
**Scope:** Provider settlement accounting only; no production implementation, staging, commit, push, or working-tree cleanup.

## Verdict

**BLOCKED — ACCOUNTING AUTHORITY ALIGNMENT REQUIRED BEFORE SETTLEMENT ACCOUNTING IMPLEMENTATION**

Phase 3.47 successfully established durable, idempotent provider-settlement evidence. It is not yet safe to implement the journal transition for gross payout, provider fees, fee GST, adjustments, and net bank deposit because the repository contains two materially different accounting authorities.

This is not a defect in settlement identity/persistence. It is a prerequisite at the ledger-authority boundary.

## Findings

### 1. Runtime accounting authority already models provider clearing correctly

`apps/api/src/accounting-service.js` governs account `1110` as **Bank / Payment Clearing** with role `bank_clearing`, and account `2110` as **Customer Advances / Unapplied Customer Receipts** with role `customer_advances`.

The receipt-first payment path is:

```text
Dr 1110 Bank / Payment Clearing
Cr 2110 Customer Advances / Unapplied Customer Receipts
```

That is compatible with a later settlement transition, but only if settlement credits an explicit actual-bank ledger account and clears the provider portion of `1110`.

### 2. The PostgreSQL accounting path disagrees with that model

`apps/api/src/postgres-accounting.js` defines a different default chart:

```text
1110 Bank Account
2100 Accounts Payable
2200 Output GST / Tax Payable
2210 Input GST / Tax Credit
```

It does not define `2110 Customer Advances / Unapplied Customer Receipts`, does not use the runtime split GST accounts `2201`/`2202`/`2203` and `2211`/`2212`/`2213`, and its derived invoice-payment path posts directly to `1110` as a bank account. The same module also treats `1110` as part of cash-and-bank reporting.

This creates an unresolved semantic conflict:

```text
Runtime authority:       1110 = provider clearing; actual bank is separate
PostgreSQL authority:    1110 = bank account
```

Settlement accounting cannot safely decide whether a payout is clearing `1110`, depositing to `1110`, or moving between two accounts while these paths disagree.

### 3. Settlement evidence is correctly inert today

The settlement persistence path stores gross amount, provider fee, fee tax, adjustment, net amount, destination bank information, payment links, and `accountingStatus: "not_posted"`. No settlement journal currently moves value out of `1110`, and no Banking reconciliation side effect is introduced. This preserves the 3.47 boundary and should remain unchanged until the accounting authority is aligned.

### 4. Bank reconciliation has the required account distinction, but it does not resolve the ledger conflict

`apps/api/src/store.js` distinguishes `bank`, `cash`, and `clearing` accounts and stores an explicit `ledgerAccountId`. `apps/api/src/bank-reconciliation-service.js` derives internal transactions from journal lines associated with that ledger account. This is sufficient infrastructure for a later settlement-to-bank linkage, but it does not make the conflicting PostgreSQL chart safe by itself.

## Required accounting decision before implementation

The architecture should preserve the following economic sequence:

```text
Provider capture
  Dr 1110 Bank / Payment Clearing
  Cr 2110 Customer Advance / A/R-related authority

Provider payout / settlement
  Dr actual merchant bank account       net deposit
  Dr gateway fee expense                 provider fee
  Dr input GST / fee-tax receivable     recoverable fee GST, if applicable
  Cr 1110 Bank / Payment Clearing       gross clearing amount
  plus/minus explicit adjustment lines  only when evidenced and classified
```

The exact fee and GST accounts must be selected from the governed chart and tax authority. They must not be improvised inside PAY-SETTLE-01B. In particular, the implementation must distinguish:

- provider fee expense from a settlement adjustment;
- recoverable GST from non-recoverable tax or a provider withholding;
- gross provider payout evidence from the net amount that reaches the bank;
- provider clearing `1110` from the actual bank ledger account used by Banking.

## Smallest prerequisite package

Before PAY-SETTLE-01B, select and implement a narrowly bounded accounting-authority alignment package, for example:

**`ACCT-SETTLE-01 / AUTH-ACCOUNTING-ALIGN-01 — Settlement Accounting Authority Alignment`**

Its minimum purpose should be to:

1. identify the single production accounting authority for settlement journals;
2. reconcile or retire the divergent `postgres-accounting.js` chart/posting path;
3. make `1110` unambiguously a provider-clearing account and require an explicit actual-bank ledger account for payout deposits;
4. confirm governed accounts for gateway fees, fee GST, and settlement adjustments;
5. ensure reporting and Banking consume the same account semantics; and
6. preserve 3.47's evidence-only `accountingStatus: "not_posted"` boundary until settlement posting is implemented.

This prerequisite must not implement settlement journals, mutate existing 3.47 evidence, or add gateway/UI behavior unless the authority-alignment design explicitly requires a narrowly bounded compatibility change.

## Package selection

**Do not proceed directly to PAY-SETTLE-01B implementation.** First run an implementation-selection/readiness gate for `ACCT-SETTLE-01 / AUTH-ACCOUNTING-ALIGN-01`. After that package is accepted and committed, rerun settlement accounting readiness and define the atomic settlement journal package.

## Working-tree and commit status

- No production files were modified by this gate.
- No files were staged, committed, or pushed.
- The existing Android modification and unrelated/untracked artifacts remain untouched.
- The 3.47 six-file commit remains the current baseline at `e82dd9230c511ab8c6667446ab0ff201781e2c16`.
