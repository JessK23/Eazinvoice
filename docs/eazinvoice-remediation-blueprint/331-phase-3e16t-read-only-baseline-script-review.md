# Phase 3E.16T — Read-Only Baseline Script Review

## Verdict

**READY FOR USER-SIDE READ-ONLY BASELINE CHECK**

The previous baseline script was narrowed to eliminate `set_config('app.rls_bypass', ...)`. The corrected procedure uses `BEGIN READ ONLY`, SELECT-only queries, and `ROLLBACK` after inspection. It fails closed if the runtime role cannot see RLS-protected records.

The script must not substitute an unverified bypass or treat hidden records as absent. If the role lacks the approved read visibility, the result is `FAIL` with an access discrepancy and financial acceptance remains blocked.

No script was executed by Codex and no database changes were made.
