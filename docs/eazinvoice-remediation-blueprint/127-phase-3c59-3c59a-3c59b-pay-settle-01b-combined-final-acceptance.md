# Phase 3C.59 + 3C.59A + 3C.59B — Combined Final Acceptance

**PHASE:** PAY-SETTLE-01B combined independent final acceptance  
**BASELINE:** `b173acb395af4fffd9840beedc53768408013b15`  
**VERDICT:** CORRECTION REQUIRED

## Boundary

`HEAD` and `origin/main` remain at the stated baseline and the staging index is
empty. The cumulative candidate consists of the expected 3.59/3.59A/3.59B
implementation files, Reports 122, 124, and 126, and the settlement tests.
Reports 123 and 125 are failed-acceptance history and Report 127 is acceptance
evidence; none is approved for the implementation commit. Android and unrelated
workspace artifacts remain outside the boundary.

## Verification

- Focused settlement/evidence/fee suites: **24 passed, 0 failed**.
- Accounting, migration, Payment, PAY-ATOMIC, Allocation, Customer Advance,
  recovery, Banking, and reporting regressions: **80 passed, 0 failed**.
- `npm run lint`: **PASS**.
- `npm run build`: **PASS**.
- `npm run db:verify-state`: **PASS**.
- `npm run db:verify-reports`: **PASS**.
- `git diff --check`: **PASS**, expected LF/CRLF warnings only.

**LIVE POSTGRESQL VERIFICATION OUTSTANDING**  
**LIVE POSTGRESQL CONCURRENCY VERIFICATION OUTSTANDING**  
**LIVE RAZORPAY VERIFICATION OUTSTANDING**

## Report 123 Blocker 1 — closed

Migration 025 is required through the transaction client. The durable,
business-scoped row is locked and must have the expected version, completed
status, and current canonical chart fingerprint. Missing, wrong-tenant,
manual-review, incomplete, and stale states fail closed.

## Report 123 Blocker 2 and Report 125 blocker — structurally closed

The centralized clearing calculation uses captured amount, posted settlement
consumption, and completed refund/reversal accounting identities. Shared
financial-event identity counts once; distinct identities may count separately;
missing lineage and over-reduction fail closed. Focused tests cover shared and
distinct identities, ambiguity, and over-reduction.

## Remaining blocker — canonical 1110/bank ledger semantics

Settlement posting requires one existing active tenant 1110 record with
`accountRole === "bank_clearing"`, but it does not also validate the canonical
asset/debit semantics (`accountType === "asset"` and
`normalBalance === "debit"`). Migration fingerprint validation describes the
expected chart but does not, by itself, prove that the current runtime ledger
record still has those fields.

The destination bank ledger is similarly checked for active status and exclusion
from 1110/clearing, but not for genuine bank-ledger semantics of asset/debit.
An incompatible current ledger record can therefore pass the posting guard and
receive settlement economics. This violates the required fail-closed authority
for 1110 and the destination bank.

## Other results

The simple journal remains exactly:

```text
Dr Actual Bank                 net
Dr 5300 Payment Provider Fees  fee
Cr 1110 Provider Clearing      gross
```

Tax, TDS, adjustments, FX, Banking reconciliation, PAY-ATOMIC, Payment,
Allocation, Customer Advance, A/R, and UI boundaries remain untouched.
Idempotent retry checks the already-posted settlement before availability
validation. The PostgreSQL mutation boundary remains the financial authority.

## Report audits

- **Report 122:** PARTIALLY ACCURATE; its original migration/clearing claims
  required later corrections.
- **Report 124:** PARTIALLY ACCURATE; migration was corrected, but the original
  report did not establish lineage overlap safety.
- **Report 126:** PARTIALLY ACCURATE; lineage correction is materially sound,
  but it did not close current 1110/destination-ledger semantic validation.

## Required narrow correction

Keep the settlement journal and lineage model unchanged. Require current
transaction-time canonical semantics for 1110 and the destination bank ledger,
including account type and normal balance, with no automatic repair or account
creation. Add focused negative tests for incompatible 1110 and bank-ledger
records and verify ledger inertness.

## Commit decision

No files are approved for commit. Report 127 is acceptance evidence only and
must not be included in the implementation commit.
