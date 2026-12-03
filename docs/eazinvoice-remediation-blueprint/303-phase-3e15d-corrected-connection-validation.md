# Phase 3E.15D — Corrected Connection and Guarded Validation

**Package:** ACCT-EXPENSE-01  
**Date:** 2026-10-14  
**Mode:** One authorized rollback-only local PostgreSQL validation

## Connection correction

The prior failure used the normal `.env`/`DATABASE_URL`, which resolves to `eazinvoice`. The existing supported test-only override in `.env.test.local` was used without editing either file or changing the application configuration.

Read-only identity verification through that explicit connection passed:

- database: `eazinvoice_test`;
- role: `eazinvoice_test_runtime`;
- host: local IPv6 loopback (`::1`), port `5432`;
- server: PostgreSQL 17.11;
- compatible users present: `usr_0020`, `usr_0021`.

## Mandatory pre-write stop

The corrected connection exposed substantial existing accounting state, contrary to the expected Phase 3E.15D baseline of two reusable users and 37 missing fixture records. The validation stopped before `BEGIN`, before acquiring the validation transaction lock, and before the first mutation.

Read-only baseline evidence included:

- 21 businesses;
- 200 ledger accounts;
- 14 bank accounts;
- 7 accounting periods;
- 18 journal entries and 38 journal lines;
- 12 existing Expenses and 4 Expense reversals;
- 2 opening-balance sets;
- 365 indexed records;
- 1 state document;
- 21 users, including the two compatible users;
- 10 subscriptions and 5 team memberships.

This is database-state drift relative to the authorized corrected fixture manifest. It is not safe to run the 37-record partial completion or derive a ceiling from the old empty-fixture assumptions. No existing records were modified, deleted, or used as a substitute fixture.

## Validation result

| Item | Result |
|---|---|
| Database identity | Verified as `eazinvoice_test` |
| Existing users | 2 compatible users present |
| Missing fixture records | Not established; expected empty-fixture baseline failed |
| Derived write ceiling | Not reached |
| Actual row effects | 0; no transaction mutation began |
| DML statements | 0 |
| `flush()` | Not reached |
| Accounting readback | Not reached |
| Rollback | Not reached; no transaction began |
| Independent postcheck | Not required; no writes occurred |
| Persistent writes | 0 |
| Commit/push/deployment | Not performed |

The one authorized attempt remains unused because the safety gate failed before fixture mutation.

## Verdict

**BLOCKED BEFORE WRITES — OTHER SAFETY GATE FAILED**

The next action requires a new read-only reconciliation of the actual `eazinvoice_test` baseline against the intended fixture manifest. Do not run the authorized validation against this populated state, reset the database, delete existing accounting records, or reuse the 37-record ceiling without an updated manifest and explicit authorization.
