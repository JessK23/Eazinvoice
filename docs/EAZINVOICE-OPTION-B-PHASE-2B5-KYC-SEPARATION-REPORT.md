# EazInvoice Option B — Phase 2B.5 KYC Separation Foundation

Status: `EAZINVOICE_OPTION_B_PHASE_2B5_KYC_SEPARATION_OFFLINE_READY`

## Scope and worktree reconciliation

HEAD at entry: `276183ef1335572d0b1ed87157dbbf3b1e69509f`. The worktree already contained extensive staged/unstaged and untracked changes before this phase, including `database/migration-manifest-026-034.json`, migration files 035–044 and 046–053, API modules, tests and prior draft artifacts. Their provenance cannot be established from `git status` alone; they were preserved. No reset, revert, stash, commit, deletion or overwrite was performed.

Entry hashes captured for protected files:

- `database/migration-manifest-026-034.json`: `57B349848567E4D7B3831578BF50E809BE740678CA89E4114F15CD84F0C54A75`
- `database/migrations/003_core_business_tables.sql`: `39AB733541333500EED3276F9AA2E018310A2898B299CC108E1D684F16D458C6`
- `database/migrations/012_canonical_business_identity.sql`: `9CA9DC9AF854EC51E669606B7DF9F6B67E9F7CB485D8FD58C3557237C76643B9`
- `database/migrations/022_production_data_integrity_rls.sql`: `76F32952C587B754E841CAFA3870D1288E32AF21E5CD292F286ED0F17FA804C9`
- `database/migrations/025_accounting_authority_alignment.sql`: `2741A8007AA73AE6B149C93E9D6897817CA0213C0721B7AF756C052F95318426`
- `database/migrations/042_kyc_authoritative_verification.sql`: `C8D8872E3C70FDE4F8A94260836F1056C24979A9DB417CD071E3C4536F439D4B`
- `database/migrations/052_trusted_kyc_decision_authority_candidate.sql`: `EC7578E70CB3D0B1ED47ABD7C990FCF714F3D380AE43E12669927E9C2B0007BB`

These are phase-entry working-tree hashes, not proof of an approved historical baseline. Final hashes were checked unchanged after implementation.

## Existing architecture and compatibility finding

Migration 042 creates `kyc_verification_cases`, consents, provider attempts, evidence, decisions and provider events with `user_id` plus nullable `business_id`, and installs user/business-scoped RLS. The current `kyc-persistence-service.js` sets `app.kyc_user_id` and `app.business_id` and queries by user/business. Candidate 052 adds trusted decisions and FORCE RLS but remains business-scoped and is excluded from the approved manifest. This is a confirmed company-scope compatibility blocker, not a reason to edit either migration.

Baseline document registry migration 024 is business/user-oriented. Existing provider and document modules are retained as compatibility inputs. No competing operational KYC entity was introduced here; the drafts define the required forward-only separation: User KYC keyed by `user_id`, Company KYC keyed by `(business_id, company_id)`, and explicitly bounded parent-level records only if separately approved.

## Added artifacts

- `database/design/user-kyc-foundation-DRAFT-NOT-EXECUTABLE.sql`
- `database/design/company-kyc-foundation-DRAFT-NOT-EXECUTABLE.sql`
- `database/design/historical-kyc-ownership-audit-DRAFT-NOT-EXECUTABLE.sql`
- `apps/api/src/kyc-ownership-authorization-contract.js`
- `tests/option-b-phase-2b5.test.js`
- This report.

The module is not imported by startup or routes. Drafts are outside executable discovery, contain no transaction commands, and are not in the manifest.

## KYC contracts

User KYC remains independent of company selection and is accessible to the subject user only unless specialized authority is explicitly supplied. Company KYC requires explicit company selection, valid parent-company relationship, eligible membership or separately bounded specialized authority, and operation scope. Documents and provider events are subject-bound; email, raw GUCs, business-only membership and equal IDs are insufficient. Sensitive retrieval requires purpose-bound authorization and must not expose documents through predictable public paths or logs.

Lifecycle transitions are modeled as a contract only: `not_submitted → draft/submitted → under_review → verified/rejected/resubmission_required`, with expiry/revocation paths. Existing approved statuses must be reconciled before implementation. Decisions remain append-only and provider events require request binding, authenticity, idempotency and replay/staleness handling.

## Migration disposition and dependency graph

`042_kyc_authoritative_verification.sql`: preserve immutable historical bytes; classify as business/user-scoped compatibility input and block company activation until forward remediation is approved.

`052_trusted_kyc_decision_authority_candidate.sql`: preserve and keep excluded; its trusted decision mechanism is useful only after company subject identity, service authority and least-privilege contracts are reconciled.

Future order: baseline-025 inventory → canonical companies → historical KYC audit/mapping → separate User/Company KYC ownership → document/reference constraints → specialized authority → application compatibility → RLS/FORCE RLS activation → PostgreSQL acceptance. No migration number or executable track was created.

## 70-item acceptance traceability

| Items | Evidence | Status |
|---|---|---|
| 1–8 identity and ownership | Offline behavioral tests + draft contract | PASS offline; live schema deferred |
| 9–16 User/Company separation | Offline behavioral tests + draft contract | PASS contract; application/RLS deferred |
| 17–27 document integrity/privacy | Offline document/event tests + documented contract | PASS contract; storage/RLS deferred |
| 28–39 authorization boundaries | Offline authorization tests + Phase 2B.3 dependency | PASS offline; live privileges deferred |
| 40–50 lifecycle/provider integrity | Offline lifecycle/provider tests + documented contract | PASS modeled; provider/live persistence deferred |
| 51–57 historical ownership | Audit draft and no-backfill contract | PASS design; audit execution deferred |
| 58–62 subscription/account lifecycle | Prior Phase 2A/2B.2 contract inspection | PASS preserved; runtime deferred |
| 63–70 repository/operational safety | Hash capture, structural checks and source inspection | PASS for repository-only scope; live controls deferred |

The grouped rows cover all 70 numbered requirements in order. They are not claims of PostgreSQL enforcement, provider verification, document storage testing, or application-route activation.

## Offline results

Focused Phase 2B.5 tests: 7 passing. JavaScript syntax checks and `git diff --check` passed. Prior Phase 2B.1–2B.4 regression tests remain required and were not replaced. No PostgreSQL connection, SQL execution, provider call, document processing, migration, role/grant change, RLS activation or startup operation occurred.

## Blockers and next gate

1. Resolve historical business-scoped KYC ownership without automatic main-company assignment.
2. Approve forward-only remediation for 042/052 compatibility.
3. Complete Phase 2B.6 RLS/application integration design and tests.
4. Perform separately authorized PostgreSQL 17 checks for roles, FORCE RLS, policies, ledger state and effective privileges.
5. Complete disposable acceptance and restore/recovery verification.
6. Obtain protected migration trust anchor and all Phase 1C-R2 live gates.

The migration execution lockout remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`. Stage 3 remains NO-GO.
