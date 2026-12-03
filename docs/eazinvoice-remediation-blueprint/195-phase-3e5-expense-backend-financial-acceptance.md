# Phase 3E.5 — Independent Expense Backend Financial Acceptance

## Baseline and safety

- Repository baseline: `814ab49529cb60e9e2085bd46195c58741a44eab` (`HEAD == origin/main`).
- Review mode was read-only. No source changes, staging, commit, push, deployment, PostgreSQL writes, or configuration changes were performed.
- Existing Android and unrelated worktree changes remain preserved.

## Accepted claims

The implementation and focused tests support these parts of the approved MVP:

- Expense and reversal state are business-scoped.
- Posting uses existing immutable financial-event and journal primitives.
- The normal journal is balanced: debit an eligible expense account and credit an eligible actual bank/cash ledger.
- `1110` clearing and cross-business ledger mappings are rejected.
- Currency, positive amount, exact accounting date, zero-tax, payee, period, role, and exact idempotency validation exist.
- Original Expense records remain linked to reversal records and original journals.
- Focused tests: **5 passed, 0 failed**.
- Syntax and `git diff --check`: passed.

## Material blockers

### 1. Reversal of reconciled expenses is not guarded

`reverseExpenseLocal` validates the Expense and journal linkage but does not inspect `bankReconciliationMatches` for a matched record referencing the Expense's journal/source or bank journal line. A posted Expense whose bank transaction is already reconciled can therefore be reversed without an established correction/unmatch policy. The correction must fail closed unless the existing reconciliation/accounting authority explicitly supports the correction sequence.

### 2. Cash-balance policy is not enforced

The implementation validates that the funding record is an active bank/cash account, but it does not calculate or enforce an available cash balance before posting a cash-funded Expense. The approved contract requires rejection where the existing cash-account policy prohibits a negative balance. Codex must either reuse an existing authoritative balance/available-funds policy or stop and document that the policy is unavailable; it must not invent a second balance authority.

### 3. Reversal reason is optional

The reversal record stores `reason`, but the command accepts an empty reason. The approved audit-trail safeguard requires a nonblank reason, authorized actor, timestamps, and linkage. The actor/timestamps/linkage are present; the mandatory reason is not.

## Non-blocking/deferred findings

- Potential duplicate detection currently means business-scoped idempotency-key reuse only. That correctly preserves repeated legitimate expenses, but no non-blocking duplicate warning/detection surface exists. This may remain deferred if explicitly documented as an MVP limitation; it must not become an automatic block based only on amount/date/payee.
- Receipt attachments are not implemented. Reuse of DocumentService is not required to accept the zero-tax financial MVP if attachments are explicitly deferred and no unsafe attachment authority is implied.
- Live PostgreSQL persistence/reload and multi-process concurrency remain unverified because the environment still returns `EACCES` for localhost PostgreSQL access. These are runtime limitations, not evidence of a code-level pass.
- Broad HTTP tests remain affected by the previously documented Windows/Codex localhost `EACCES` restriction.

## Recommended correction boundary

Implement a narrow Phase 3E.5A correction only for:

1. mandatory nonblank reversal reason;
2. fail-closed reversal when the original bank/cash journal transaction is reconciled, using the existing reconciliation identity;
3. reuse or establish, only if an existing governed primitive supports it, the approved cash-availability check before cash-funded posting.

Do not add GST, A/P, reimbursements, recurring expenses, FX, attachments, a new bank-balance engine, or a new reconciliation framework in the correction.

## Verdict

**CORRECTION REQUIRED**

The Expense foundation should not be committed until the three material blockers above are corrected and independently re-accepted. The core accounting design does not require redesign.
