# Phase 3E.16Z — Baseline Visibility Reconciliation

## Scope

Read-only source reconciliation of the Phase 3E.16Y live result. No database call, summary request, projection rebuild, fixture repair, RLS change, grant, acceptance retry, commit, or deployment was performed.

## Why the inspector saw zero Expenses

The inspector queried `eazinvoice_records` with `record_type = 'expense'`. That is not the same source used by the authenticated application’s Expense API. Expenses are part of the serialized authoritative state collection (`STATE_COLLECTIONS` includes `expenses` and `expenseReversals`) stored in `eazinvoice_state_documents`; the API hydrates that state through the approved application path.

Consequently, zero tenant-visible rows in `eazinvoice_records` does not prove that Expenses are absent. It shows only that the indexed-record projection does not expose those Expense objects under that query/context. This explains the difference from the authenticated API response showing `exp_0009`–`exp_0012`.

## Why the global version was null

`eazinvoice_state_documents` is protected by forced RLS/service-only policy. The inspector correctly used the tenant/actor context and did not use `app.rls_bypass`; that context cannot read the global state document. Therefore `version = null` is an expected security-boundary result, not evidence of a changed version.

The existing `loadAuthoritativeStateFromPostgres()` and `describePostgresState()` paths use the service transaction context (`rlsBypass: true`) and are internal application mechanisms, not a user-facing runtime-role read-only contract. Reusing them from a new inspector would either bypass the stated restriction or create a privileged inspection surface. No such workaround is justified.

## Confirmed live evidence

The permitted Windows execution verified:

- database `eazinvoice_test`;
- role `eazinvoice_test_runtime`;
- bank balance ₹17,850;
- cash balance ₹500;
- six tenant-visible journals and thirteen tenant-visible journal lines.

These balances are strong evidence for the Expense funding rule, but the global state version/count baseline remains unverified.

## Historical reconciliation

The authenticated API evidence remains consistent with the approved historical interpretation: `exp_0010` is reversed by `exprev_0004`; `exp_0012` remains recorded and is associated with `ajrnl_0018`. There is no evidence authorizing historical modification.

## Previous summary GET writes

Static source inspection confirms that summary GET can perform UPSERTs, deletes and derived-ledger replacements through `syncAccountingFoundation()`. Whether earlier calls committed any net changes cannot be established from the current tenant-scoped inspector, and no safe global audit path is available under the stated restrictions. This remains unresolved.

## Minimum safe next action

Choose one explicitly authorized option:

1. Have the application owner expose a narrowly scoped, read-only baseline endpoint that uses the existing service context internally, returns only sanitized counts/version/digests for the local test environment, and cannot mutate state; or
2. Have the user run an existing trusted local service inspection command that already has the approved service context and capture its read-only output.

Do not add a general database bypass, change RLS, call `/accounting/summary`, rebuild projections, or infer global counts from tenant-visible counts.

## Verdict

**NO-GO — balances are verified, but global baseline/version and prior summary side effects remain unresolved.**

