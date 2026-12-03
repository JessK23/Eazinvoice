# EAZINVOICE PHASE 3C ENTRY GATE REPORT

## Baseline

| Item | Result |
|---|---|
| Branch | `main` |
| HEAD | `b0a550623ecfc022031a07082d65c62ad9f107ec` |
| origin/main | `b0a550623ecfc022031a07082d65c62ad9f107ec` |
| Tracked modification | pre-existing `android/app/build.gradle` |
| Untracked state | pre-existing Gradle/tmp/screenshots/docs/plugins/tools plus prior audit packages; preserved |
| Staged files | none |

No cleanup, reset, restore, staging, commit or push was performed.

## Documentation reviewed

- Phase 3A: 22 files, complete package.
- Phase 3B: 25 files, complete package.
- Phase 3B.5: 31 files before this report, complete package.
- Repository areas: `apps/api/src`, `apps/web`, `apps/mobile`, `database/migrations`, `scripts`, `tests`, `package.json`, persistence transition/technical architecture docs, and plan/document-storage modules.

## Repository verification

The leading dependency was checked against `persistence.js`, `production-config.js`, `postgres.js`, `postgres-state.js`, `postgres-core-sync.js`, `postgres-financial-sync.js`, `postgres-entitlements.js`, `postgres-reporting.js`, `postgres-persistence-adapter.js`, `server.js`, `store.js`, `model.js`, `demo.js`, database migrations, Postgres verification scripts, and related tests.

The repository confirms that JSON/runtime state remains the source under the documented default transition flags; Postgres can be dual-written, can serve normalized reports/entitlements behind flags, and can become startup storage with `EAZINVOICE_STORAGE=postgres`. Production configuration rejects non-Postgres storage, but local/configured behavior remains intentionally transitional. This is an authority boundary problem, not evidence that all data should be migrated in one package.

## Phase 3B.5 preconditions

| Precondition | Status | Evidence | Blocks Package #1? | Action |
|---|---|---|---|---|
| All major 3A capabilities mapped | SATISFIED | 40-item master matrix | No | maintain traceability |
| All 3B target modules mapped | SATISFIED | target/remediation packages | No | maintain traceability |
| Authority conflicts classified | SATISFIED | 02–05, 22 | No | approve boundary |
| Major pages/actions classified | SATISFIED | 06–08 | No | runtime-check later |
| Major workflows have end states | SATISFIED as target / current runtime required | 20, 08 | Yes for broad UI work; no for authority contract | capture later |
| Web/Mobile differences documented | SATISFIED | 07, 19 | No | contract later |
| Dependencies resolved | SATISFIABLE STATICALLY NOW | graph plus repository verification | No | narrow package boundary |
| No critical ambiguity | NOT SATISFIED | persistence/report/KYC runtime unknowns | Yes for cutover, not for contract definition | no production authority switch in Package #1 |
| BUILD vs EXPOSE separated | SATISFIED | 11, 12, master matrix | No | preserve decisions |
| Data compatibility documented | SATISFIED for planning | 04, 25 | No | no migration in Package #1 |
| Runtime unknowns separated | SATISFIED | 23 | No | execute before cutover |

The unresolved persistence evidence blocks a broad migration or source switch, but does not block a narrowly scoped authority-contract package that makes the current modes explicit and testable.

## Critical remediation review

| ID | Title/package | Blocks | Static understanding | Runtime required | Eligible first? |
|---|---|---|---|---|---|
| EAZ-3B5-001 | Runtime/Postgres authority → 3C-AUTH-01 | 002,003,005,006,029, later waves | yes, code and flags clear | yes for cutover | **Yes, narrowly** |
| EAZ-3B5-006 | Report mirror authority → 3C-AUTH-03 | reports/UI | partial; source depends on 001 | yes | No; follows 001 |
| EAZ-3B5-015 | Invoice lifecycle → 3D-SALES-01 | lifecycle UI | yes | yes for UI outcomes | No; authority boundary first |
| EAZ-3B5-016 | PO/WO lifecycle → 3D-PUR-01 | purchase UI | yes | yes for UI outcomes | No; authority boundary first |
| EAZ-3B5-024 | DocumentService/registry → 3C-DOC-01 | document consumers | yes | storage/deployed proof | No; existing authority is already stable enough to preserve |
| EAZ-3B5-027 | Entitlement gates → 3C-BASE-02 | gated UI/actions | yes | Postgres mirror proof | No; depends on source contract |
| EAZ-3B5-036 | Payment/idempotency → 3C-BASE-03 | financial action safety | partial | retry/provider proof | No; shared contract depends on stable read/write boundary |

Highest risk is not automatically first. EAZ-001 is first because it is the prerequisite that reduces ambiguity for several other authorities while permitting compatibility retention.

## Atomic package review — all 21 packages

| Package | Wave / IDs | Risk | Blocked by | Blocks | First eligible? / reason |
|---|---|---|---|---|---|
| 3C-AUTH-01 | 3C / 001,002 | Critical | none | KYC, reports, contracts, UI | **YES — selected; first authority boundary** |
| 3C-AUTH-02 | 3C / 003,004 | High | AUTH-01 | KYC surfaces | No — persistence/document compatibility first |
| 3C-AUTH-03 | 3C / 005,006 | Critical/High | AUTH-01 | reports/UI | No — source ambiguous until AUTH-01 |
| 3C-BASE-01 | 3C / 007–009 | High | AUTH-01/02 | Web structure | No — account/business reads vary by source |
| 3C-BASE-02 | 3C / 027,028 | Critical/High | AUTH-01 | gated surfaces | No — entitlement mirrors depend on source |
| 3C-BASE-03 | 3C / 029,035,036 | Critical/High | AUTH-01/03 | Web/Mobile/Eazy | No — lifecycle/report authority unresolved |
| 3D-WEB-01 | 3D / 008,010,030 | Medium | BASE | Web flows | No — broad UI blast radius |
| 3D-FLOW-01 | 3D / 011,013 | High | BASE | customer actions | No — client result depends on authority contract |
| 3D-FLOW-02 | 3D / 012,014 | High | BASE | vendor actions | No — same |
| 3D-FLOW-03 | 3D / 038,039 | High/Medium | FLOW-01/02 | safe navigation | No — requires corrected object flows |
| 3D-SALES-01 | 3D / 015,020 | Critical/High | BASE | sales UI | No — lifecycle package follows contracts |
| 3D-PUR-01 | 3D / 016 | Critical | BASE | purchase UI | No — lifecycle package follows contracts |
| 3D-ACCT-01 | 3D / 022 | High | AUTH-03 | accounting UI | No — reporting/source boundary first |
| 3E-PUR-01 | 3E / 017 | High | AUTH/BASE | expense/attachments | No — exposure is safe only after shared authority |
| 3E-PUR-02 | 3E / 018 | High | PUR-01/ACCT | expense workflow | No — BUILD and accounting-sensitive |
| 3E-SALES-01 | 3E / 019 | High | SALES-01 | quotation workflow | No — BUILD and lifecycle-sensitive |
| 3E-BANK-01 | 3E / 021,037 | High | AUTH-03 | banking UI | No — mutation behavior/runtime unknown |
| 3E-DOC-01 | 3E / 024,025 | Critical/Medium | capability packages | attachments | No — consumers are later; authority itself already exists |
| 3F-MOB-01 | 3F / 031,032 | Medium | shared contracts | device parity | No — must follow authority/contracts |
| 3F-EAZY-01 | 3F / 026 | High | shared contracts | AI parity | No — Eazy must consume, not define authority |
| 3G-RETIRE-01 | 3G / 033,040 | Low | all replacements/runtime | retirement | No — late by definition |

## Dependency graph validation

### Validated edges

- Persistence authority → KYC transition: KYC read/write/fallback behavior is source-sensitive.
- Persistence authority → reporting authority: documented flags explicitly select JSON/Postgres report reads.
- Persistence authority → shared action contracts: write results and idempotency must not be defined against an unknown source.
- Shared contracts → Web flows → Mobile/Eazy parity: clients should consume stable domain outcomes.
- Vendor-bill/Quotation/Expense surfaces → shared contracts and authority: exposure/build cannot safely precede them.
- Replacement/runtime acceptance → retirement: directly required by the retirement gates.

### Questionable edges

- The graph implies all shared action contract work must wait for complete reporting normalization. A narrow contract-definition/test package can begin after AUTH-01’s boundary is established, but its production wiring should wait for the relevant domain authority.
- The graph groups all persistence authority under one package. The repository supports a safer interpretation: contract/source-selection first, entity-by-entity cutover later.

### Missing edges

- `3C-AUTH-01` must explicitly depend on production schema/readiness and parity verification before changing any active source.
- Document registry/storage verification should be a regression dependency for any source cutover touching KYC or generated documents.
- Razorpay/subscription write authority must remain runtime-verified before entitlement source changes.

### Contradictory edges

No direct contradiction between the graph and repository code. The graph is higher-level than the actual transition flags, so the selected package is narrowed to avoid interpreting it as a big-bang migration.

## Candidate shortlist

### 1. 3C-AUTH-01 — PostgreSQL/runtime authority contract (selected)

Advantages: no predecessor; unblocks multiple packages; directly addresses the highest-leverage conflict; can be bounded to authority declaration, source-selection matrix, compatibility behavior and tests; no UI or schema rewrite required. Risk is high if expanded into cutover, so the dossier below forbids that expansion.

### 2. 3C-BASE-03 — Shared action/lifecycle contracts

Advantages: high leverage and independently testable for selected actions. Rejected as first because current report/persistence source selection affects write/read outcomes and because its full scope spans invoice, PO, payment, PDF, Web, Mobile and Eazy.

### 3. 3C-AUTH-03 — Reporting authority

Advantages: resolves duplicated reporting surfaces. Rejected as first because report source selection is explicitly controlled by `EAZINVOICE_REPORTS_SOURCE` and core-table synchronization; it depends on persistence authority and accounting/report parity.

## SELECTED FIRST PACKAGE

### Identity

```text
PACKAGE ID: 3C-AUTH-01
PACKAGE TITLE: PostgreSQL/runtime authority contract
IMPLEMENTATION WAVE: 3C — Authority normalization
REMEDIATION IDS: EAZ-3B5-001, EAZ-3B5-002
PRIMARY DOMAIN: Persistence / platform authority
RISK: CRITICAL if expanded; HIGH for the bounded contract package
```

### Why this package is first

The repository has an explicit transition architecture, not an accidental single store: JSON/runtime state remains the source in documented modes; Postgres can be dual-written, can serve normalized report/entitlement reads, and can be selected as startup storage. Because later UI and action packages depend on what a read/write actually means, a source-of-truth contract is the first dependency-safe boundary.

The package is atomic only if it stops at: entity-by-entity authority declaration; active-mode detection; explicit compatibility/fallback semantics; diagnostics; and focused verification. It must not migrate all records, change production source selection, rewrite migrations, or restructure clients. That boundary unblocks KYC/reporting/action-contract decisions without introducing another source.

### Current state

`apps/api/src/persistence.js` saves runtime state and can dual-write Postgres. `production-config.js` validates production Postgres requirements. `postgres-state.js` stores state documents. `postgres-core-sync.js` and `postgres-financial-sync.js` maintain normalized mirrors. `postgres-reporting.js` and `postgres-entitlements.js` support optional reads. `server.js` selects behavior using `EAZINVOICE_STORAGE`, `EAZINVOICE_POSTGRES_DUAL_WRITE`, `EAZINVOICE_CORE_TABLE_SYNC`, `EAZINVOICE_REPORTS_SOURCE` and `EAZINVOICE_ENTITLEMENTS_SOURCE`, with some runtime fallback. Scripts verify/sync/reconcile but are not themselves proof of the deployed state.

### Target state for this package

One explicit authority matrix is encoded and testable for each entity family: current mode, write source, read source, mirror role, fallback behavior, and divergence diagnostics. PostgreSQL is recorded as the target production authority, while runtime JSON/state remains a declared compatibility source until later cutover criteria pass. No broad source switch occurs in this package.

### Authorities that must be preserved

| Authority | Treatment |
|---|---|
| Tenant/business access | PRESERVE AS-IS |
| Accounting authority | PRESERVE AS-IS; no posting changes |
| KYC authority | PRESERVE; no status change |
| Document authority | PRESERVE `DocumentService`/registry |
| Payment authority | PRESERVE Razorpay/runtime activation behavior |
| Entitlement authority | PRESERVE server gates and compatibility reads |
| Lifecycle authority | PRESERVE invoice/PO/WO transitions |
| Numbering authority | PRESERVE server allocation |

### Likely files

**Expected to change in a future implementation of this package:** narrowly scoped persistence authority contract/diagnostic code and focused persistence tests.

**May require change:** `apps/api/src/persistence.js`, `apps/api/src/production-config.js`, `apps/api/src/postgres-state.js`, `apps/api/src/postgres-persistence-adapter.js`, `apps/api/src/postgres.js`, `apps/api/src/server.js` only where source-selection diagnostics are surfaced; `scripts/postgres-verify-state.mjs`, `scripts/postgres-verify-core.mjs`, `scripts/postgres-verify-reports.mjs`, `scripts/postgres-verify-entitlements.mjs`; relevant `tests/api.test.js` and Postgres verification tests.

**Must not change:** `apps/web/**`, `apps/mobile/**`, `apps/api/src/accounting-service.js`, lifecycle/numbering semantics, `database/migrations/**`, `apps/api/src/document-service.js`, KYC reviewer behavior, Razorpay verification, `package.json`, Android files and environment/deployment configuration.

### APIs/routes

No business API route should change in this package. Diagnostic/readiness surfaces already involved include `/readyz`, `/admin/persistence`, `/admin/subscription-audit`, `/reports/summary` and optional Postgres verification scripts. If an API response change becomes necessary, the package has expanded and must stop for re-review.

### Data/persistence

Read/write authority remains whatever the active current mode already declares. Compatibility remains; dual-read/dual-write behavior is not removed; no backfill is required; no migration is introduced; no legacy source is retired. Existing-record behavior is unchanged. The target authority is PostgreSQL, but activation is deferred to a separately verified cutover package.

### Interface/domain impact

- Web: none expected; no page or handler changes.
- Mobile: none expected.
- Eazy: none expected.
- Accounting: none; only persistence diagnostics/verification.
- Documents: none; registry/storage untouched.
- KYC: none; compatibility and reviewer authority untouched.
- Subscription: no payment/entitlement behavior change; only source consistency diagnostics if already supported.

### Migration decision

```text
DATABASE MIGRATION REQUIRED: NO
```

The schema already contains the transition/state/core structures. Adding a migration would expand the package and require a separate gate.

### Compatibility plan

```text
DUAL READ REQUIRED? Existing behavior preserved; no new dual-read policy introduced.
DUAL WRITE REQUIRED? Preserve existing configured dual-write only.
BACKFILL REQUIRED? No.
LAZY MIGRATION? Deferred to later cutover decision.
LEGACY FALLBACK? Preserve existing runtime/JSON fallback.
RETIREMENT IN THIS PACKAGE? No.
```

### Focused future tests

- persistence mode/authority matrix tests for JSON, dual-write and Postgres modes;
- startup/config diagnostics for production and non-production;
- state round-trip and entity parity using existing `scripts/postgres-verify-state.mjs` and `tests/api.test.js` patterns;
- core/report/entitlement verification scripts remain green;
- fallback behavior when Postgres is unavailable does not silently claim Postgres authority;
- no tenant-scope or business-access regression.

Regression tests should cover invoice, payment, customer, business profile, PO/WO, subscription and report reads/writes. No Web, Mobile, KYC, Document or Accounting semantic changes are expected; their existing tests remain regression gates rather than package implementation targets.

### Binary acceptance checklist

- [ ] Every supported entity family has a documented current read/write/mirror role.
- [ ] Active configuration mode is observable without changing business behavior.
- [ ] PostgreSQL target authority is documented without activating a cutover.
- [ ] Runtime-store compatibility remains intact.
- [ ] No migration is introduced.
- [ ] No UI/API business result changes.
- [ ] No accounting, numbering, lifecycle, KYC, payment or document semantics change.
- [ ] State/core/report/entitlement verification evidence is available or explicitly records unavailable runtime infrastructure.
- [ ] Tenant/business isolation tests pass.
- [ ] Focused and required regression tests pass.
- [ ] `git diff --check` is clean.
- [ ] Only package-scoped files are changed in a future implementation.

### Stop conditions for future 3C.1 implementation

Stop immediately if: the repository requires a schema redesign; a migration is unexpectedly necessary; active source selection must change; a financial/lifecycle/KYC/payment/document behavior changes; any Web/Mobile/Eazy file is required; parity cannot be established; Postgres credentials/schema are unavailable for a claimed verification; tenant isolation is uncertain; existing tests contradict the authority matrix; or the work expands into reporting, KYC, entitlement or UI restructuring.

### Future commit boundary

Expected future commit: only the narrowly scoped authority-contract/diagnostic implementation and its persistence-focused tests/docs. Suggested message: `chore(persistence): define runtime-postgres authority boundary`. No commit is made now.

## Why other candidates are not first

KYC depends on persistence/document compatibility and reviewer-state verification. Reports depends on persistence and accounting source parity. Shared action contracts depend on stable read/write and reporting semantics. Customer/vendor UI corrections are visible but broad and can be safely sequenced after the authority contract. Expense and Quotation are BUILD items and therefore later. Mobile, Eazy and retirement are explicitly downstream.

## Likely Package #2

```text
LIKELY NEXT PACKAGE: 3C-AUTH-02 — KYC registry transition
WHY IT FOLLOWS: It is the next authority/compatibility boundary after persistence modes are explicit and it unblocks safe Business/KYC surface separation.
WHAT MUST PASS FIRST: 3C-AUTH-01 acceptance, document registry/storage verification, historical KYC dual-read/reconciliation evidence, and no-loss reviewer-state regression.
```

## Git state

At gate completion the expected state remains: pre-existing `M android/app/build.gradle`; pre-existing untracked artifacts; prior audit/architecture/remediation documentation; no staged files. `git diff --check` should be run by the future implementation agent and is included as an acceptance criterion. This report itself is the only new file from this Entry Gate task.

## No-change confirmation

No production code, Web code, Mobile code, API behavior, persistence behavior, accounting, KYC behavior, DocumentService, tests, migrations, dependencies, package configuration, Render configuration or Android configuration was changed. `android/app/build.gradle` was untouched. No commit or push occurred.

## FINAL VERDICT

**PHASE 3C ENTRY GATE — FIRST PACKAGE SELECTED WITH BLOCKING PRECONDITIONS**

The package is selected, but the production implementation must first satisfy the explicit runtime/parity preconditions in this report. The preconditions block authority cutover, not the preparation of the narrowly scoped implementation prompt.

NEXT ACTION:
Prepare a Phase 3C.1 implementation prompt for:

`3C-AUTH-01 — PostgreSQL/runtime authority contract`

No other implementation package should be included in Phase 3C.1.

