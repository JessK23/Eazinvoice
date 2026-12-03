# Phase 3E.16U — RLS-Aware Baseline Verification

## Verdict

**NO-GO — BASELINE REQUIRES APPROVED AUTHENTICATED READ CONTEXT**

## Finding

The runtime role and database are correct, but `eazinvoice_ledger_accounts` and `eazinvoice_state_documents` are RLS-enabled and forced. A direct SQL session without tenant context legitimately sees zero rows; that result cannot be interpreted as an empty database.

The existing tenant-scoped mechanism is a transaction-local `app.business_id` context. The application uses it while resolving authorized business reads. The application also has an internal service-context path for authoritative state loading, but the baseline script must not invent or independently enable a bypass.

## Safe verification path

Use the already authenticated Alpha session and the application's normal read-only GET endpoints for `biz_0020`:

- `/accounting/accounts?businessId=biz_0020`
- `/accounting/journals?businessId=biz_0020`
- `/bank/accounts?businessId=biz_0020`
- `/expenses?businessId=biz_0020`
- `/me`

These reads exercise the same authorization and tenant context as the application. The script must fail closed if any endpoint is unavailable or returns an empty result where the expected fixture is required.

Global state-document/version and all-business physical counts cannot be safely obtained by the uncontexted runtime role. They require the existing application's approved read-only service inspection path; direct zero-row SQL is insufficient evidence.

## Safety

- No RLS policy or grant changes.
- No `app.rls_bypass` in the user-facing baseline script.
- No financial writes.
- No fixture changes.
- No acceptance retry.

## Decision

Do not proceed to Expense posting until the authenticated Alpha read path confirms the expected business-scoped fixtures and an approved inspection path confirms the global state baseline.
