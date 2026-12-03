# Phase 3E.16K — Per-Mutation PostgreSQL Write-Ceiling Guard

## Verdict

**PER-MUTATION GUARD INTEGRATION VERIFIED — LIVE ACCEPTANCE READY PENDING BASELINE PREFLIGHT**

## Implementation

- Expense posting now passes the internal operation label `expense.post`.
- Expense reversal now passes the internal operation label `expense.reverse`.
- The labels are assigned in the server-side store path and are not accepted from browser request fields.
- The PostgreSQL transaction layer forwards the operation to the guarded ceiling factory before the transaction can commit.
- The guarded PostgreSQL Playwright launcher selects `EAZINVOICE_WRITE_CEILING` for `expense.post` and `EAZINVOICE_REVERSAL_WRITE_CEILING` for `expense.reverse`.
- Missing or unknown operation ceilings fail closed.
- The launcher requires both calibrated positive ceilings before startup.
- Existing JSON runner behavior and accounting business logic were not changed.

## Verification

- Syntax checks for the modified PostgreSQL/store/launcher modules: passed.
- Expense accounting and write-footprint tests: **30 passed, 0 failed**.
- PostgreSQL Playwright discovery with posting ceiling `1427`, reversal ceiling `1468`, and isolated port `3113`: passed.
- Exactly one executable browser acceptance test is discovered.
- `git diff --check`: completed; only pre-existing line-ending warnings were reported.
- No live Expense posting, reversal, rejection, fixture mutation, commit, push, or deployment was performed.

## Safety limitation

The actual browser-to-PostgreSQL acceptance sequence remains unexecuted. Report 317's baseline must still be revalidated immediately before live execution; the calibrated ceilings must not be reused if that baseline has materially changed.
