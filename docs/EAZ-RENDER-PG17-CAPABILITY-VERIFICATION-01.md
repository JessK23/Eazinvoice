# EazInvoice — Render PostgreSQL 17 Capability Verification Requirements

This document defines evidence to obtain from Render or an authorized staging
database. It must not be executed as part of this milestone.

## Role and authority questions

Confirm whether the managed database owner or approved administrative identity
can, within the target database:

- Create/alter required LOGIN and NOLOGIN roles without cluster-wide impact.
- Set NO SUPERUSER, NO CREATEDB, NO CREATEROLE, NO REPLICATION,
  NO BYPASSRLS and NOINHERIT attributes.
- Grant/revoke database, schema, table, sequence and function privileges.
- Transfer ownership of SECURITY DEFINER functions and protected tables.
- Create `pgcrypto` or other required extensions.
- Enable and FORCE RLS and create policies.
- Inspect direct, inherited and PUBLIC ACLs.
- Set default privileges safely for approved object creators.

Required roles include bootstrap owner/provisioner, startup-read, tenant-runtime,
tenant-broker, session lifecycle/owner, global audit owner/writer, global-state
service and any separately approved candidate role. Candidate migrations
046–052 must not be treated as production-approved.

## Required identity evidence

For each role, collect sanitized catalog evidence for LOGIN/NOLOGIN, SUPERUSER,
BYPASSRLS, CREATEDB, CREATEROLE, REPLICATION, INHERIT, memberships in both
directions, database ownership, object ownership and direct/effective/PUBLIC
privileges. Do not retrieve credentials or application data.

## Migration evidence

Confirm Render can execute the approved manifest 001–044 and 053, including
ledger/checksum handling, without silently applying 046–052. Confirm role and
ownership prerequisites for migrations 027, 032, 034, 035, 043 and 053.
Record transaction failure, partial-application and recovery behavior. A
normal application restart must not run migrations.

## TLS and endpoint evidence

Confirm the Render connection contract: host/database identity, PostgreSQL 17.x,
TLS mode, certificate chain, hostname verification, CA requirements, rotation
behavior and failure behavior. Determine whether Render supplies a private CA,
publicly verifiable certificate or a platform-specific trust mechanism. Never
disable certificate verification as a workaround.

## Dashboard/deployment evidence

Obtain the configured service build/start/predeploy commands, secret bindings,
database attachment, health/readiness paths, branch/revision policy, deploy
permissions, rollback behavior and staging/production separation. The
repository contains no verified Render manifest or workflow; dashboard facts
must be supplied independently.

## Read-only verification methods

Use a separately authorized inspection against the staging/maintenance target
only. Verify endpoint, database, `session_user`, `current_user`, PostgreSQL
17.x, role attributes, memberships, ownership, ACLs, migration ledger, RLS and
FORCE RLS. Do not connect to production for capability discovery. Any required
privileged attestation must be separately approved and must not modify objects.

## Stop conditions

Stop on unknown managed-service privileges, inability to establish restricted
roles, ownership ambiguity, missing TLS verification, checksum/ledger drift,
unexpected PUBLIC privileges, missing FORCE RLS, production/staging overlap,
or any requirement for superuser/BYPASSRLS/runtime privilege expansion.

## Authorization boundaries

Capability verification, role provisioning, migration execution, Render
dashboard inspection, staging deployment and production release each require
separate authorization. No capability is confirmed by source inspection alone.
