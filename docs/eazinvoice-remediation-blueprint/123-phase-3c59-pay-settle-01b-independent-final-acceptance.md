# Phase 3C.59 — PAY-SETTLE-01B Independent Final Acceptance

**Mode:** Read-only adversarial acceptance  
**Baseline:** `b173acb395af4fffd9840beedc53768408013b15`  
**Candidate:** PAY-SETTLE-01B plus Report 122  
**Verdict:** CORRECTION REQUIRED

## Boundary verification

`HEAD` and `origin/main` remain equal to the stated baseline. The index is
empty. The intended candidate files are the three API files, the settlement
accounting test, and Report 122. The pre-existing Android modification and
untracked workspace artifacts remain outside the candidate and were not
modified. No prior report was changed.

## Verification performed

- Focused settlement/evidence/fee suites: **17 passed, 0 failed**.
- Relevant accounting, migration, allocation, PAY-ATOMIC, recovery, Banking,
  and reporting regressions: **80 passed, 0 failed**.
- `npm run lint`: **PASS**.
- `npm run build`: **PASS**.
- `npm run db:verify-state`: **PASS**.
- `npm run db:verify-reports`: **PASS**.
- `git diff --check`: **PASS**, with expected LF/CRLF warnings only.

These results establish that the supported simple journal is structurally
implemented, but they do not close the following authority defects.

## Blocker 1 — migration authority is optional at posting time

`postProviderSettlementAccountingLocal` rejects only when the in-memory
business object happens to contain `accountingAuthorityStatus` and that value
is not `completed`. A missing value is accepted. The durable migration-025
authority is held in PostgreSQL's accounting-authority migration record, but
the settlement posting path does not transactionally read and require that
record to be completed with the current chart fingerprint.

Therefore a business with missing, incomplete, `manual_review`, conflicting,
or otherwise unresolved migration authority can reach the settlement journal
path. This fails the required migration fail-closed invariant.

## Blocker 2 — refund/reversal state is not revalidated for clearing

Posting requires `Payment.status === "captured"`, but payment reversal updates
the effective/economic state (`reversedAmount`, `effectiveAmount`, and
`economicStatus`) without changing the raw status to a non-captured value.
Customer refunds are likewise represented separately. The settlement posting
loop does not consult effective reversal/refund amounts before accepting the
linked clearing amount.

A Payment that was captured when evidence was created can therefore remain
eligible for a full settlement after a later refund or reversal. That can
credit 1110 and the actual bank/fee journal against clearing value that is no
longer economically available. The required failure is ledger-inert posting,
not merely a later reconciliation warning.

## Findings that passed structurally

The candidate correctly provides the simple zero-tax journal:

```text
Dr actual bank  9,800
Dr 5300            200
Cr 1110         10,000
```

The journal is balanced, zero-fee lines are omitted, tax/withholding/
adjustment evidence is blocked, destination bank and provider-fee authority
checks are tenant-scoped, Banking statement state is not mutated, and the
PostgreSQL mutation wrapper contains journal and settlement-status changes in
one authoritative transaction. The current tests do not establish live
multi-process settlement concurrency, but the two blockers above already
prevent commit.

## Report 122 audit

**PARTIALLY ACCURATE.** Its supported-class and journal claims are generally
accurate, and its stated verification results are reproducible. Its claim that
posting validates “valid migration state” is overstated: the runtime check is
optional and is not a durable migration-authority lookup. Its unsupported
refund/reversal boundary is also not closed by the implementation.

## Required surgical correction

Keep the settlement journal design unchanged. Before creating the financial
event/journal, require the authoritative migration-025 completion/fingerprint
inside the same mutation boundary, and revalidate each linked Payment's
effective captured/clearing availability after posted reversals and processed
refunds. Reject the settlement with no journal or status mutation when either
condition fails. Then rerun the combined acceptance, including the migration
failure matrix and refund/reversal-after-evidence scenarios.

## Commit decision

No implementation files are approved for commit. Report 123 is acceptance
evidence only and is not automatically part of a future implementation
commit.
