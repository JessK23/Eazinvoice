# PostgreSQL state-document dependency audit — 2026-10-31

Status: `POSTGRESQL_PERSISTENCE_REFACTOR_PARTIAL — SPECIFIC_BLOCKERS`

## Confirmed startup dependency

`createServerAsync()` selects `createPostgresPersistenceAdapter()` when `EAZINVOICE_STORAGE=postgres`. That adapter immediately calls `loadAuthoritativeStateFromPostgres()`, which calls `loadStateWithClient()` and reads `eazinvoice_state_documents` before the API can become ready.

Migration 022 FORCE-RLS-protects `eazinvoice_state_documents` with a service-only policy based on `eazinvoice_rls_bypass()`. The tenant runtime role therefore cannot safely load the global snapshot. Granting `BYPASSRLS` or a broad service role would violate the approved architecture.

## Dependency matrix

| State-document operation | Current path | Domain | Required target |
|---|---|---|---|
| Startup load | `createPostgresPersistenceAdapter` → `loadAuthoritativeStateFromPostgres` | Global snapshot containing mixed domains | Remove from normal startup; initialize repositories only |
| Snapshot save | `saveStateToPostgres` / `saveStateToPostgresWithinTransaction` | Mixed users, companies, accounting and audit state | Replace by normalized, company-scoped operations |
| Fixture bootstrap | `createE2eFixture` through persistence adapter | Test users/companies/entitlements | Use guarded provisioning service and explicit company context |
| Normal accounting | State adapter plus normalized sync | Tenant accounting | Normalized PostgreSQL repositories with transaction-local business context |
| Sessions | `eazinvoice_authoritative_sessions` | Global security/session lifecycle | Existing dedicated session role |
| Global audit | `eazinvoice_global_security_audit_events` | Global security | Existing dedicated audit writer |
| Company audit | `eazinvoice_business_audit_events` | Tenant business audit | Tenant RLS and membership context |
| Provisioning | `eazinvoice_bootstrap_company` | Company initialization | Existing provisioner/bootstrap role and function |
| Legacy compatibility | JSON/state snapshot import and sync helpers | Migration support | Retain only behind explicit migration/compatibility tooling |

## Normalized repositories already present

The repository contains normalized PostgreSQL modules for core state synchronization, accounting, entitlements, reporting, business provisioning and sessions. Migrations 012–033 add immutable business identity, company membership, entitlements, accounting tables, RLS/FORCE RLS and provisioning functions.

The unresolved issue is that the API still treats the mixed state document as the authoritative in-memory object required at startup. Switching to the existing normalized modules requires function-by-function call-site migration; replacing the adapter with JSON would violate PostgreSQL authority.

## Required refactor packages

1. Introduce repository interfaces for identity, companies, memberships, entitlements and accounting reads/writes.
2. Add an explicit authorized-company context resolver that validates session, membership, permission and entitlement.
3. Set transaction-local business context for each company-scoped PostgreSQL operation and release pooled connections without context leakage.
4. Move fixture provisioning to the canonical PostgreSQL provisioning function or a narrowly scoped bootstrap transaction.
5. Retire state-document reads from normal API startup only after all production call sites have normalized replacements and compatibility evidence.
6. Keep state-document import/reconciliation tooling separate and never use it as a silent runtime fallback.

## Not changed in this audit

No state table, RLS policy, role privilege, accounting code, running service or database was modified. No migration was executed. A fourth acceptance run is not authorized until this refactor is implemented and reviewed.
