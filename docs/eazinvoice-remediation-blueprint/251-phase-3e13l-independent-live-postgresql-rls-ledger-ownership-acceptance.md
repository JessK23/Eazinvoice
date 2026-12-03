# Phase 3E.13L — Independent Live PostgreSQL RLS and Ledger Ownership Acceptance

## Final verdict

**CORRECTION REQUIRED — BUSINESS AUTHORIZATION BYPASS CONFIRMED**

The Phase 3E.13K source correction successfully removed the original RLS column mismatch for valid business scopes, but the live application still accepts an arbitrary request-supplied `businessId`. The invalid scope was passed to accounting authority initialization and ledger-account creation without first proving that the authenticated actor is authorized for that business.

Expense acceptance is stopped. No further live requests, fixture provisioning or financial posting should be attempted until this boundary is corrected.

## Environment and baseline

- Database: `eazinvoice_test`
- PostgreSQL: local loopback `::1:5432`
- Runtime role: `eazinvoice_test_runtime`
- Existing fixtures reused: `biz_0018`, `biz_0019`
- Repository branch: `main`
- Expected source baseline: `fc5b196942249c61cb953f96f94195718a44b4f3`
- The local test server was stopped after the failed acceptance probe.
- No source, migration or policy changes were made during this acceptance.

## Live checks executed

An existing E2E session was replayed for the known fixture owners. The normal authenticated `/accounting/accounts` route was called with the isolated PostgreSQL-backed application:

| Scope | Result |
|---|---|
| `biz_0018` / `usr_0018` | HTTP 200; accounts returned |
| `biz_0019` / `usr_0019` | HTTP 200; accounts returned |
| `biz_9999` / `usr_0018` | HTTP 200; accounts returned — **invalid** |

The last request was intentionally invalid. There is no `biz_9999` business row, and the authenticated owner was not authorized for it. The request should have failed closed before accounting authority initialization.

## Unintended isolated-test-database mutation

The invalid request caused the application to initialize accounting authority for the unrecognized scope. A subsequent read-only inventory found:

- `eazinvoice_ledger_accounts`: **23** rows scoped to `biz_9999`;
- `eazinvoice_accounting_authority_migrations`: **1** row scoped to `biz_9999`;
- `eazinvoice_ledger_transactions`: 0;
- `eazinvoice_ledger_entries`: 0;
- `eazinvoice_journal_entries`: 0;
- `eazinvoice_journal_lines`: 0;
- `eazinvoice_accounting_authority_mappings`: 0;
- `eazinvoice_businesses`: 0 rows for `biz_9999`.

No Expense, reversal, bank/cash, opening-balance or journal financial records were created. The 24 authority/account rows are nevertheless unauthorized test-database writes and require a separately authorized cleanup or test-database reset decision. They were not deleted in this phase.

## What passed

- The valid `biz_0018` accounting read returned HTTP 200.
- The valid `biz_0019` accounting read returned HTTP 200.
- The original RLS `business_id` policy mismatch did not recur for those valid scopes.
- No cross-business financial records were produced.

These results are insufficient for acceptance because the invalid-scope test failed the tenant-authorization requirement.

## Confirmed defect

The `/accounting/accounts` server route forwards raw query parameters directly to `getLedgerAccounts()` rather than first validating the requested business through the existing workspace authorization boundary. `getLedgerAccounts()` then runs accounting-authority initialization using the unverified value.

The source correction therefore established RLS-compatible persistence but did not establish request-level business authorization. RLS cannot compensate when the application itself sets `app.business_id` to an arbitrary request value.

## Required narrow correction

Before invoking any accounting authority or ledger initialization, the accounting route must:

1. Resolve the requested business through the existing authenticated workspace/membership authorization contract.
2. Reject missing, unknown, stale or unauthorized business IDs.
3. Pass only the validated business ID and authorized workspace owner into the accounting service.
4. Preserve the accepted `business_id` RLS ownership correction.
5. Ensure invalid requests perform no accounting initialization writes.

The correction must be applied consistently to account listing and other accounting routes that currently pass raw `businessId` values into PostgreSQL-backed accounting methods. It must not add a new authorization bypass or rely on `app.rls_bypass`.

## Acceptance criteria after correction

- `biz_0018` and `biz_0019` authorized reads succeed repeatedly.
- A nonexistent business returns a fail-closed 400/403 response.
- A real but unauthorized business returns a fail-closed 400/403 response.
- Invalid requests create no accounting-authority, ledger or financial rows.
- The two valid businesses remain isolated.
- `business_id` remains populated on any newly initialized ledger rows.
- No Expense, journal, reversal, opening-balance or browser financial workflow runs until this gate passes.

## Final output

- **Phase:** 3E.13L
- **Valid live RLS reads:** passed for `biz_0018` and `biz_0019`
- **Invalid-scope rejection:** failed
- **Unauthorized test-database writes:** 23 ledger accounts and 1 authority migration row
- **Financial records:** none created by the invalid probe
- **Source/database changes during acceptance:** none
- **Cleanup:** pending separate authorization
- **Final verdict:** **CORRECTION REQUIRED — BUSINESS AUTHORIZATION BYPASS CONFIRMED**
