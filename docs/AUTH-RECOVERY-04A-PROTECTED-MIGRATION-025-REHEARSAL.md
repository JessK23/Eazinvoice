# AUTH-RECOVERY-04A — Protected Migration 025 Rehearsal

Status: `AUTH-RECOVERY-04A PASS — ISOLATED REHEARSAL COMPLETE`

## Scope and safety

The approved run used only the local PostgreSQL source `localhost/eazinvoice`. The original database was read-only throughout and remained at migration 024. No production, Render, Supabase, guarded acceptance database, account, membership, permission or financial record was modified.

## Backup

- PostgreSQL: 17.11 on Windows
- Protected backup: `C:\Users\Jess\AppData\Local\EazInvoiceProtectedRecovery\20261102031113\eazinvoice.source.dump`
- Access control: inheritance removed; current Windows account granted full control
- Format: custom `pg_dump`, with owner and privilege restoration disabled
- SHA-256: `def09778954b87b5c0854f9549a3fec50cbb0c4f171e2f17e8b2a62e276bbe4a`
- Size: 248,435 bytes

The backup and rehearsal database were intentionally preserved for review; no cleanup or source rollback was performed.

## Isolated restoration and migration

Rehearsal database: `eazinvoice_rehearsal_20261102031113`

Migration 024 was present before migration. Migration 025 completed successfully in a transaction, created the accounting-authority tables, and recorded its migration marker. Counts were unchanged:

| Data set | Before | After |
|---|---:|---:|
| Users | 38 | 38 |
| Businesses | 38 | 38 |
| Team memberships | 1 | 1 |
| Ledger accounts | 0 | 0 |
| Journal entries | 0 | 0 |
| Journal lines | 0 | 0 |
| Subscriptions | 2 | 2 |

## API startup

The API started successfully against the rehearsal database on isolated port `3011` and passed its health check. The child process was stopped after verification. No login, OTP request or production route was exercised.

## Source preservation check

After the rehearsal, the original database still reported migration 024 and no migration 025 marker. This confirms migration 025 was not applied to the original database.

## Files used

- `scripts/auth-recovery-04a-rehearsal.mjs`
- `scripts/auth-recovery-04a-api-startup.mjs`

Credentials and connection strings were not included in the report or command output.

## Remaining limitations

This rehearsal establishes backup restoration, migration compatibility, row-count preservation and isolated API startup. It does not authorize applying migration 025 to the original database, prove production readiness, or replace a separate authorization review of the original administrator's memberships and permissions.
