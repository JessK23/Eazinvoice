# Global security audit migration proposal — 2026-10-31

Status: **PROPOSED — NOT EXECUTED**

## Purpose

Global session events such as `session.revoked` do not necessarily have a `business_id`. They must not be forced into the tenant-scoped `eazinvoice_audit_events` table or recorded by bypassing tenant RLS.

## Proposed table

`eazinvoice_global_security_audit_events`:

- `event_id uuid primary key`
- `idempotency_key text not null unique`
- `event_type text not null`
- `actor_user_id text not null`
- `target_user_id text null`
- `target_session_reference char(64) not null`
- `business_id text null`
- `metadata jsonb not null default '{}'::jsonb`
- `occurred_at timestamptz not null`
- append-only trigger preventing UPDATE and DELETE
- unique constraint over the event identifier

No bearer token, password, authorization code or raw session value is stored.

## Roles

Create a dedicated non-superuser writer role with only INSERT permission on the table and sequence/identity requirements. Grant SELECT only to a separate security-review role if required. Do not grant the session lifecycle role access to this table and do not grant tenant-runtime an RLS bypass.

The application must connect through `EAZINVOICE_SECURITY_AUDIT_DATABASE_URL`, independently identity-checked against the same disposable or production PostgreSQL instance and expected audit-writer role.

## Migration and rollback

The migration must be added to the explicit manifest only after review. It must create the table, append-only trigger, role grants and required indexes. Rollback should revoke grants and remove only the newly created objects after an evidence-preserving export/review; no existing audit tables or events may be deleted.

This proposal has not been executed against any database.

## Schema-validation permission correction

The API startup validator executes `SELECT migration_name FROM eazinvoice_migrations ORDER BY migration_name`. Migration 035 therefore grants `SELECT` on that table and `USAGE` on `public` to `eazinvoice_tenant_runtime`, while explicitly revoking all write, ownership and trigger privileges. This grant does not authorize migration execution or schema changes.

## Revocation consistency

Session revocation and global-audit insertion use different restricted roles and cannot be assumed atomic across PostgreSQL connections. The application therefore treats audit failure as a security acceptance failure: it returns an explicit unavailable response while retaining the revoked session state. The unique idempotency key makes retries safe and prevents duplicate `session.revoked` events. A reconciliation job may retry the same event only through the authorized writer. The session role is not broadened to obtain false transaction atomicity.
