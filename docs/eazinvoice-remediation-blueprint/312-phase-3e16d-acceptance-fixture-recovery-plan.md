# Phase 3E.16D — Acceptance Fixture Recovery and RLS Reconciliation

## Verdict

**FIXTURES PHYSICALLY PRESENT — RLS-CONTEXT ROUTING MUST BE CORRECTED BEFORE ACCEPTANCE**

The authorized read-only physical inventory resolved the apparent contradiction between Reports 304 and 310. The prior zero counts were RLS-visible counts from a session with no `app.business_id` and `app.actor_user_id`; they were not proof that the relations were physically empty.

No database writes, fixture restoration, Expense posting, cleanup, or configuration changes were performed.

## Database identity

- Database: `eazinvoice_test`
- Role: `eazinvoice_test_runtime`
- Server: local `::1:5432`
- PostgreSQL: 17.11
- Schema/search path: `public`, `"$user", public`
- RLS: enabled
- Direct session `eazinvoice_rls_bypass()`: `false`

## Physical inventory

PostgreSQL catalog/statistics show live rows owned by the test runtime role:

| Relation | Live rows |
|---|---:|
| `eazinvoice_users` | 21 |
| `eazinvoice_businesses` | 21 |
| `eazinvoice_bank_accounts` | 14 |
| `eazinvoice_ledger_accounts` | 297 |
| `eazinvoice_accounting_periods` | 7 |
| `eazinvoice_journal_entries` | 18 |
| `eazinvoice_journal_lines` | 38 |
| `eazinvoice_records` | 538 |
| `eazinvoice_state_documents` | 1 |
| `eazinvoice_migrations` | 26 |

The service-context read-only transaction confirmed:

- `biz_0020` and `biz_0021` exist.
- `bacc_0013` and `bacc_0014` exist under `biz_0020`.
- The Alpha ledger, period, category-related records, journals, and historical `exp_0012` are present.
- State document `primary` exists at version 60.
- The Alpha journal set includes the opening balance, prior Expenses, and the reversal evidence.

The service-context read used the existing application mechanism (`app.rls_bypass=true`) inside a **READ ONLY** transaction and rolled that transaction back. It did not change database state.

## Root cause of the discrepancy

The protected tables use business-scoped RLS policies, while `eazinvoice_state_documents` is service-only. A direct connection without business context or the existing service context legitimately sees zero rows from protected accounting tables. The physical catalog and service-context inventory show that the rows were not deleted or missing.

Therefore, Report 310’s zero visible rows were caused by an insufficient read context for the acceptance preflight, not by an empty database. The acceptance runner must use the same PostgreSQL service-context/business-context path as the API and the independent postcheck.

## Recovery plan

1. Do not create or restore fixtures; they already exist.
2. Fix or configure the acceptance preflight/readback so it establishes the authorized service context or business context before querying protected tables.
3. Verify the API and independent postcheck observe the same `eazinvoice_test` state.
4. Re-run Phase 3E.16 preflight only after that routing correction; no financial write authorization is consumed by this investigation.

## Safety result

- Database writes: **0**
- Fixture changes: **0**
- Historical records: preserved
- Source/configuration changes: **none**
- Commit/push/deployment: **none**

The Expense acceptance sequence remains pending, but fixture restoration is not required. The next blocker is acceptance-path RLS/service-context alignment.
