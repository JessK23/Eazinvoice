# Phase 3C.57 — ACCT-PROVIDER-FEE-01 Independent Final Acceptance

**Mode:** Read-only adversarial final acceptance  
**Baseline:** `c4f12ea43af438deebdf0ef429000383d1786277`  
**Verdict:** **PHASE 3C.57 FINAL ACCEPTANCE — CORRECTION REQUIRED**

## Summary

The provider-neutral `5300 / provider_fee_expense` authority is correctly introduced in the shared chart, and the normal bootstrap, tenant isolation, generic-`5100` protection, settlement inertness, and regression suite are substantially sound.

Acceptance is blocked by one authority-safety defect: inactive provider-fee accounts are not fail-closed, and deleted provider-fee accounts can be bypassed by creating a new canonical account during bootstrap.

## Confirmed passes

- `5300` appears once in the canonical chart as `Payment Provider Fees`.
- The role is provider-neutral: `provider_fee_expense`.
- Type is `expense`; normal balance is `debit`.
- Generic `5100` and name-only accounts are not selected.
- Duplicate active authorities fail closed.
- Wrong type/normal balance fails closed.
- Tenant-scoped resolution works after the API business-ID correction.
- ProviderSettlement remains `accountingStatus: not_posted`.
- No settlement, GST, Banking, PAY-ATOMIC, Payment, Allocation, or refund/reversal effects were added.
- Focused/relevant suite: **74 passed, 0 failed**.
- Lint, build, PostgreSQL state/report verification, and diff checks pass.

## Blocker

`getProviderFeeAccountAuthority` calls `ensureDefaultAccountingAccounts` before resolving. The resolver then excludes only `deleted` accounts, not inactive accounts.

Observed behavior:

1. A canonical `5300` account is marked inactive.
2. Resolution returns `status: canonical` and the inactive account.

This violates the requirement that inactive authority fail closed.

For a deleted canonical account, bootstrap can create a replacement `5300` and return it, silently bypassing the prior deleted authority instead of preserving a durable manual-review state.

The same risk applies to an inactive/deleted `provider_fee_expense` account on another code: bootstrap can create or select a new canonical authority without an explicit governed transition.

## Required correction

Keep the package narrow. Correct only provider-fee authority handling so that:

- inactive or deleted provider-fee authorities produce durable/manual-review semantics;
- bootstrap does not silently recreate around an inactive/deleted authority;
- resolver checks active status explicitly;
- restart/reload preserves the manual-review outcome;
- active canonical, duplicate, wrong-type, wrong-normal-balance, tenant, and generic-`5100` behavior remains unchanged.

No settlement journal, GST, Banking, PAY-ATOMIC, Payment, Allocation, refund, or chart redesign is required.

## Approved commit boundary

None. The 3C.57 candidate remains uncommitted and unstaged pending the surgical correction and combined acceptance.

## Report integrity

Report 117 remains unchanged. Report 118 is the only report created by this acceptance gate.
