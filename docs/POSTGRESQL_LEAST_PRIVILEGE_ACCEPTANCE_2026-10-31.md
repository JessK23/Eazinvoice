# PostgreSQL Least-Privilege Acceptance

Date: 2026-10-31
Branch: `eazinvoice/database-integration`
Scope: fresh disposable PostgreSQL 17 database only

## Verified evidence

- The tenant runtime role has `DELETE, INSERT, SELECT, UPDATE` on 49 tenant tables.
- The session lifecycle role has `INSERT, SELECT, UPDATE` on the authoritative session table.
- Sensitive capability issuance is executable only by `eazinvoice_tenant_broker`.
- The bootstrap function is executable by the dedicated bootstrap roles, not PUBLIC.
- Company A capability access returned one Company A row and zero Company B rows.
- A Company A runtime attempt to insert a Company B customer was rejected by FORCE RLS.
- The disposable container was removed after testing.

## Status

| Area | Result |
|---|---|
| Cross-company read isolation | PASS |
| Cross-company insert denial | PASS |
| Cross-company update denial | NOT TESTED after batch stopped on insert denial |
| Cross-company delete denial | NOT TESTED |
| Missing/forged capability denial | NOT TESTED in this run |
| Unauthorized membership/financial/session operations | NOT TESTED |
| SECURITY DEFINER ownership and public execution review | PASS for inspected functions |
| Least-privilege privilege necessity | BLOCKED |

## Finding

Migration 032 grants the tenant runtime role all four table privileges on 49 tables. FORCE RLS constrained the tested cross-company insert, but RLS is not a substitute for least privilege. The grants remain broader than demonstrated application requirements, especially DELETE and direct writes across accounting, banking, tax, subscription and session-adjacent tables.

## Required remediation

Do not edit Migration 032 in place. Produce a forward-only privilege correction after completing an operation-to-SQL inventory. Candidate design:

- Keep read access separate from write capabilities.
- Revoke DELETE from the ordinary tenant runtime role unless a specific audited operation requires it.
- Use dedicated narrowly scoped functions or roles for destructive accounting, banking, tax and membership operations.
- Keep session lifecycle writes isolated from tenant runtime access.
- Retest every authorized operation and every cross-company negative case after the correction.

Production migration remains NO-GO until this matrix is complete and the remediation is approved and retested.
