# AUTH-RECOVERY-05 — Controlled Migration 025 Execution

Status: `AUTH-RECOVERY-05 PASS`

## Scope

Migration 025 was applied only to the authorized local PostgreSQL database `localhost/eazinvoice`. No production, Render, Supabase, account, membership, permission, subscription or financial-record changes outside this migration were performed.

## Preconditions and result

- Original database was verified at migration 024 before execution.
- Protected rehearsal backup existed and had previously restored successfully.
- Migration applied: `025_accounting_authority_alignment`
- Migration marker recorded successfully.
- Authority tables created successfully:
  - `eazinvoice_accounting_authority_migrations`
  - `eazinvoice_accounting_authority_mappings`

## Integrity comparison

| Data set | Before | After |
|---|---:|---:|
| Users | 38 | 38 |
| Businesses | 38 | 38 |
| Team memberships | 1 | 1 |
| Ledger accounts | 0 | 0 |
| Journal entries | 0 | 0 |
| Journal lines | 0 | 0 |
| Subscriptions | 2 | 2 |

All recorded counts were unchanged.

## API startup

The API started successfully against the migrated original database on isolated local port `3011` and passed its health check. The temporary process was stopped after verification. No login, OTP request or account modification was performed.

## Files used

- `scripts/auth-recovery-05-apply.mjs`
- `scripts/auth-recovery-04a-api-startup.mjs`

Credentials and connection strings were not recorded in output or this report.

## Remaining gates

Migration 025 compatibility and local API startup are verified. Actual administrator login, company Dashboard access and the KYC browser walkthrough remain separate checks. Production automated KYC remains `NO-GO`.
