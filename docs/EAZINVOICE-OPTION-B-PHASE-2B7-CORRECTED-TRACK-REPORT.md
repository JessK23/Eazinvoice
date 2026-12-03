# EazInvoice Option B — Phase 2B.7 Corrected Migration Track

Status: `EAZINVOICE_OPTION_B_PHASE_2B7_CORRECTED_TRACK_OFFLINE_READY`

## Scope

This phase produced a descriptive, non-executable corrected-track candidate. It did not modify numbered migrations, the operational manifest, migration-track registration, database state, roles, grants, RLS, application startup or migration approval.

## Artifacts

- `database/design/option-b-corrected-track-DESIGN-ONLY.json`
- `database/design/option-b-corrected-track-dependencies-DRAFT.json`
- `docs/EAZINVOICE-OPTION-B-HISTORICAL-BASELINE-RECONCILIATION.md`
- `docs/EAZINVOICE-OPTION-B-MIGRATION-DISPOSITION-REGISTER.md`
- `tests/option-b-phase-2b7.test.js`
- This report.

The dependency descriptor contains deterministic design units, SHA-256 hashes, prerequisites, transaction ownership, audit gates, blocked historical units and excluded candidates. It explicitly remains outside executable discovery and has no approval token/signature.

## Baseline and provenance findings

Entry HEAD was `276183ef1335572d0b1ed87157dbbf3b1e69509f`. The worktree already contained modified tracked files, a modified manifest and extensive untracked migration/design/report artifacts. Provenance cannot be established from Git status alone. Current working-tree hashes were recorded for the manifest and relevant numbered migrations and matched at phase exit. These are not independently approved historical hashes; baseline verification remains blocked.

The expected baseline through 025, duplicate migration-006 handling and 032/033 aliases remain historical reported evidence, not live verification. No migration is classified as applied merely because its file exists.

## Disposition

001–025 remain historical inputs pending baseline verification. 026–044 are retained as compatibility inputs, with 027, 032, 039 and 042 blocked under the corrected architecture. 046–052 remain excluded candidates. 053 remains a separate least-privilege startup-read concern. The disposition register records the complete range and no numbered file was modified.

## Corrected dependency graph

The candidate order is: verified baseline → company identity → membership/entitlement → historical accounting/KYC audits → accounting ownership → accounting integrity → User KYC → Company KYC → company authorization → RLS/user-parent policies → specialized authority → coordinated activation/acceptance. The descriptor detects missing dependencies, duplicate identities and cycles. It does not imply that this design order is an approved executable order.

Historical mapping precedes constraint validation. Unresolved ownership remains blocked. Supersession is distinct from ledger application. Ledger records may not be fabricated, rewritten or used to represent unexecuted historical SQL.

## Compatibility and transition requirements

Future transition must reconcile 027 identity collapse; 032 business-only authorization; 039 business-scoped allocation integrity; 042 business-scoped KYC; 052 candidate specialized authority; legacy permissive RLS OR behavior; SECURITY DEFINER ownership/search_path/EXECUTE; transaction-incompatible SQL; and startup-read separation. Application traffic must remain locked out during incomplete ownership, constraint, authorization or RLS transition. Recovery may require transaction rollback, controlled forward remediation or restore-based recovery; destructive rollback is not assumed.

## 80-item acceptance traceability

| Items | Evidence | Status |
|---|---|---|
| 1–12 historical baseline/provenance | Git/source reconciliation and hash capture | PASS recording; approval/live state deferred |
| 13–24 migration disposition | Source-based reconciliation and disposition register | PASS design; execution blocked |
| 25–35 canonical foundation | Prior Phase 2B.1–2B.6 artifacts and compatibility review | PASS offline design; schema/live validation deferred |
| 36–50 dependency/transaction integrity | Deterministic descriptor and offline tests | PASS offline model; runner/live execution deferred |
| 51–65 security/accounting integration | Prior contracts plus transition design | PASS design; PostgreSQL/application enforcement deferred |
| 66–80 candidate-track/operational safety | Structural validation and lockout test | PASS repository-only scope; operational gates deferred |

All 80 acceptance items are covered by the grouped ranges in order. They are not claims of historical application or PostgreSQL enforcement.

## Tests

Focused Phase 2B.7 tests: 7 passed. Combined Phase 2B.1–2B.7 regression suite: 46 passed. JavaScript syntax checks and `git diff --check` passed. Protected hashes matched phase-entry values. No PostgreSQL connection, SQL/migration execution, role/grant/RLS change, provider call, startup or operational approval occurred.

## Readiness split

- Historical baseline reconciliation: **UNRESOLVED / BLOCKED** pending independently approved provenance.
- Corrected candidate preparation: **READY offline**.
- Executable migration track: **BLOCKED**.
- Migration safety: **PARTIAL**, lockout preserved.
- PostgreSQL execution: **BLOCKED**.
- Operational application: **BLOCKED**.
- Stage 3: **NO-GO**.

## Next bounded phase

Phase 2B.8 should independently reconcile the historical baseline and migration ledger using approved read-only evidence, then review the candidate descriptor and dependency graph. It must not activate the track or execute migrations.
