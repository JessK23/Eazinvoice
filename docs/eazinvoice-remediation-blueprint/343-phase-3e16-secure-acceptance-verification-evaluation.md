# Phase 3E.16 — Secure Acceptance Verification Evaluation

## Scope

Read-only evaluation of whether the existing service transaction context can verify the global PostgreSQL state version without weakening RLS or exposing privileged access. No source, database, or acceptance-test changes were made.

## Findings

The authoritative PostgreSQL state loader (`loadAuthoritativeStateFromPostgres` / `describePostgresState`) reads `eazinvoice_state_documents.version` through the existing internal service transaction. That transaction uses `withPostgresTransaction` with the established service-context setting (`app.rls_bypass=true`) inside the transaction. This is an internal application mechanism, not a tenant-scoped browser or runtime-role capability.

The local runtime inspector correctly uses tenant and actor context and does not bypass RLS. Because `eazinvoice_state_documents` has forced service-only RLS, `stateVersion: null` is an expected visibility result for that inspector. Reusing the service context from the browser or granting it to `eazinvoice_test_runtime` would expand privilege and is not appropriate.

## Is the global state version mandatory?

It is mandatory for claiming that the entire database-wide baseline (global version and global record counts) has been independently verified. It is not strictly mandatory for the narrower Expense safety claim, provided that acceptance is explicitly limited to `biz_0020` and the tenant-scoped financial preconditions and postconditions are independently verified.

The missing global version leaves residual risk: unrelated changes outside the authorized business could go undetected. That limitation must be recorded; the test must not claim full global-baseline verification.

## Can the existing service context be reused?

Yes, technically, by existing internal service code. No, it should not be reused by the browser or by the ordinary runtime role. A new privileged endpoint, credential, grant, policy change, or RLS bypass would be an unnecessary security expansion and is not authorized.

If a separately authorized local inspection command already invokes the internal service path, it may be used only for read-only inspection. No new privileged mechanism is required for the alternative validation below.

## Minimum secure alternative validation

Before any separately authorized financial acceptance run, verify through the existing approved tenant-scoped path:

1. Database identity is `eazinvoice_test`, the runtime role is the expected local test role, and the actor/business pair is `usr_0020` / `biz_0020`.
2. Bank `bacc_0013` is ₹17,850 and cash `bacc_0014` is ₹500.
3. No matching acceptance Expense, posting journal, or reversal already exists.
4. `expcat_0001` resolves to the business-owned canonical expense ledger (code 5100), and both funding accounts belong to the same business.
5. Server-side posting and reversal ceilings remain 1,427 and 1,468; the insufficient-balance path remains zero-write and fail-closed.
6. Execute only the already bounded sequence: one ₹250 bank Expense, reversal of that Expense, and one ₹501 cash rejection.
7. Independently verify the new Expense and both journals, balanced entries, restored bank/cash balances, absence of the rejected Expense, unchanged historical records, and unchanged Beta records.

Do not call the known write-side-effect `/accounting/summary` route, and do not use the tenant inspector's `null` state version as evidence that the state document is missing.

## Security implications

This alternative preserves forced RLS, tenant isolation, normal authenticated authorization, server-side write ceilings, and atomic posting/reversal. Its explicit limitation is that it cannot detect unrelated global changes that would have been caught by a state-version comparison. That limitation should remain visible in the acceptance report.

## Verdict

**ALTERNATIVE VALIDATION AVAILABLE**

The Expense acceptance is not globally baseline-certified, but it can be evaluated safely for `biz_0020` using the bounded tenant-scoped checks above. No live financial execution is authorized by this evaluation.
