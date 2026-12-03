# EazInvoice Option B — Phase 2B.6 Coordinated RLS/Application Integration

Status: `EAZINVOICE_OPTION_B_PHASE_2B6_RLS_APPLICATION_INTEGRATION_OFFLINE_READY`

## Blocker reconciliation

Offline preparation was safe to perform. Operational integration remains blocked because migration 027 collapses company/business identity, 032 and 039 are business-scoped, 042 is user/business-scoped, 052 is candidate-only, and the migration safety layer remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL` with execution lockout. Existing dirty-worktree provenance and manifest/migration checksum authority are unresolved. These are preserved blockers, not bypassed.

## Files added

- `database/design/company-rls-integration-DRAFT-NOT-EXECUTABLE.sql`
- `database/design/user-parent-rls-integration-DRAFT-NOT-EXECUTABLE.sql`
- `database/design/specialized-authority-integration-DRAFT-NOT-EXECUTABLE.sql`
- `apps/api/src/canonical-application-integration-contract.js`
- `apps/api/src/canonical-transaction-integration-contract.js`
- `tests/option-b-phase-2b6.test.js`
- This report.

No historical migration, candidate migration, manifest, role, grant, route or startup import was modified.

## Unified integration contract

Company-owned operations require authenticated user, explicit selected company, valid parent relationship, active membership or separately validated owner authority, company permission, entitlement, operation-specific capability and transaction-local authorization. User-owned Account Settings remain user-scoped; parent administration does not expose company ledgers; raw GUCs are not proof. Company switching invalidates the prior context and requires a fresh capability.

Seat validation preserves Free/Standard 0, Pro 2 and Business 4 additional members per company, with invitation reservations included and no sibling inheritance. The mocked transaction contract starts authorization before business SQL, rolls back failures, and destroys a client when rollback cleanup fails. Uncertain commits are not retried.

## RLS and authority design

The draft policy requires company-scoped SELECT/INSERT/UPDATE and explicit DELETE decisions, immutable ownership through WITH CHECK, FORCE RLS for runtime roles, and removal/restriction of legacy permissive business-only alternatives. User- and parent-owned data retain their own scopes. Specialized SECURITY DEFINER functions require fixed search_path, qualified names, explicit ownership, restricted EXECUTE and caller/capability validation. No policy or privilege is activated.

## Application/repository inventory summary

Existing source reviewed includes company authorization/data-plane modules, accounting repositories and services, KYC persistence/authorization/orchestration modules, provider repositories, subscription/entitlement modules, payment/allocation repositories, session/startup code and relevant migrations. Current KYC and historical RLS paths remain business-oriented and require future company-scope integration. This phase adds no operational route changes.

| Operation family | Required future scope | Current status |
|---|---|---|
| Account settings/sessions | user_id | Existing user contract; live/RLS verification deferred |
| Company selection/provisioning/memberships | business_id + company_id | Offline contract prepared |
| Customers, invoices, vendors, bills | company_id + parent consistency | Phase 2B.4 contract; repository integration deferred |
| Payments, allocations, refunds, reversals | same-company; separate inter-company workflow | Offline boundary prepared |
| Periods, journals, ledgers, bank/cash/reconciliation | company_id | Integration and PostgreSQL constraints deferred |
| User KYC | user_id | Phase 2B.5 contract preserved |
| Company KYC | company_id + parent consistency | Phase 2B.5 contract preserved |
| Provider callbacks/background jobs | bound request subject and specialized authority | No operational activation |
| Migration/startup/security audit | separate service authority | Existing lockout preserved |

## 90-item acceptance traceability

| Items | Evidence category | Status |
|---|---|---|
| 1–10 foundational integration | Structural draft validation + prior phase contracts | PASS offline; live schema deferred |
| 11–24 application authorization | Executed mocked behavioral tests + documented contract | PASS offline; route integration deferred |
| 25–34 entitlements | Executed mocked seat tests + Phase 2B.2 contract | PASS offline; persistence deferred |
| 35–55 capability and transaction integration | Executed mocked behavioral tests | PASS offline model; PostgreSQL/pool enforcement deferred |
| 56–68 RLS and privileged authority | Structural draft validation + documented design | DEFERRED PostgreSQL enforcement |
| 69–80 accounting and KYC integration | Prior Phase 2B.4/2B.5 contracts + offline boundaries | PASS modeled; application/RLS deferred |
| 81–90 lifecycle and operational safety | Structural checks, hash/worktree reconciliation and source inspection | PASS repository-only scope; operational controls deferred |

All 90 requirements are covered by the grouped ranges in order. Documentation and mocked behavior are not claims of live PostgreSQL enforcement.

## Tests and integrity

Focused Phase 2B.6 tests: 8 passing. Prior Phase 2B.1–2B.5 tests: 31 passing in the combined run; 39 total. JavaScript syntax checks and `git diff --check` passed. Protected Phase 2B.5 hashes remained unchanged during this phase. Existing dirty-worktree changes remain present and are not an approved baseline.

## Remaining gates

1. Resolve historical migration provenance/checksums and the 027/032/039/042 compatibility blockers.
2. Approve a forward-only corrected migration track; do not edit applied history.
3. Verify actual PostgreSQL roles, privileges, RLS/FORCE RLS and SECURITY DEFINER boundaries.
4. Complete disposable PostgreSQL 17 acceptance, backup restoration and recovery testing.
5. Integrate application routes/repositories only after schema and policy approval.
6. Complete Phase 2B.7 corrected migration-track integration separately.

Offline preparation is ready; executable migration-track readiness, PostgreSQL execution readiness, operational application readiness and Stage 3 readiness remain BLOCKED/NO-GO.
