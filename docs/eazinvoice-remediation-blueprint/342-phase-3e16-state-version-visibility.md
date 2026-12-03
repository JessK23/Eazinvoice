# Phase 3E.16 — PostgreSQL State-Version Visibility Resolution

## Root cause

The inspector queries the correct source:

```sql
select version
from eazinvoice_state_documents
where state_key = 'primary'
```

The application reads the same value in `apps/api/src/postgres-state.js` through `loadStateWithClient()` and `describePostgresState()`. Those existing application paths use the service transaction context because `eazinvoice_state_documents` is protected by a service-only, forced-RLS policy.

The inspector correctly establishes only `app.business_id` and `app.actor_user_id`. That context authorizes tenant financial rows but cannot expose the global state document. `null` therefore means “not visible under this approved context”; it does not establish that the row is missing.

## Security conclusion

There is no legitimate tenant-scoped query that can retrieve this global version under the current policy. Making the inspector pass would require one of the prohibited actions: RLS bypass, a broader grant/policy, or a new privileged inspection surface.

The existing `describePostgresState()` service path is not suitable for direct reuse by the runtime-role inspector without explicitly authorizing a narrowly scoped service inspection endpoint/tool and reviewing its security implications.

## Changes

No database, RLS, grant, financial record, or acceptance-test changes were made. The inspector remains fail-closed on `stateVersion === null`, which is the correct behavior under the current authorization contract.

## Validation

The existing tenant-scoped live results remain valid:

- database `eazinvoice_test`;
- runtime role `eazinvoice_test_runtime`;
- bank ₹17,850;
- cash ₹500;
- six visible journals;
- thirteen visible journal lines;
- zero indexed Expense rows, which is expected because Expenses are stored in the protected serialized state projection.

## Verdict

**BLOCKED — global state version cannot be verified within the stated security boundaries.**

The minimum safe next decision is explicit authorization for a narrowly scoped, read-only local service inspection mechanism that returns only sanitized version/count/digest data. No Playwright acceptance run should be authorized until that decision is made or the baseline requirement is formally revised.

