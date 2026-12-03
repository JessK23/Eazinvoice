# EAZINVOICE PHASE 3C NEXT-PACKAGE SELECTION REPORT

## Baseline

The requested baseline was not present in Git:

- Branch: `main`
- Actual HEAD/origin: `f1091947d6e8b4e33211cc8960cba6f76155f936`
- Expected AUTH-03 commit: `4d1dbabf2c8595bbf7dda6c932bd9c44d2f49b8c`
- AUTH-03 implementation files are present as untracked working-tree files rather than as a commit.
- Pre-existing tracked modification: `android/app/build.gradle`.
- No files were staged, committed, pushed, deleted, cleaned, or modified by this gate.

This is a Git-state discrepancy, not evidence that the AUTH-03 code is absent. The actual AUTH-03 files and tests are present and were previously validated. The selected package below is therefore conditional: AUTH-03 must be independently accepted and committed before implementing the next package.

## Completed Phase 3C Foundation

### AUTH-01 — PostgreSQL/runtime authority contract

Defines entity-level persistence modes, current read/write authority, compatibility behavior, diagnostics, and PostgreSQL target authority without performing a cutover.

It does not change active persistence routing, migrations, accounting, payment, KYC, DocumentService, Web, Mobile, or Eazy behavior.

### AUTH-02 — KYC registry transition

Establishes registry-backed KYC documents and DocumentService as authority for current records, preserves historical legacy-only compatibility, fails closed for broken registry-backed records, and preserves reviewer/payment/tenant behavior.

It does not retire legacy fields, alter KYC approval authority, change storage providers, or redesign KYC UI.

### AUTH-03 — Reporting authority

The working-tree implementation describes Reports as read/projection authority, distinguishes PostgreSQL-selected fail-closed `/reports/summary`, unavailable non-PostgreSQL `/reports/summary`, PostgreSQL-backed-or-unavailable `/accounting/summary`, and genuinely runtime-backed financial reports.

It does not route production reports, alter accounting, perform a cutover, or change Web/Mobile/Eazy behavior.

AUTH-03 is implementation-complete in the working tree but not committed at the requested baseline. That must be resolved before the next implementation package begins.

## 21-Package Status Matrix

| Package | Purpose | Hard dependencies | Status | Authority prerequisites | Dependency-safe now? | Reason |
|---|---|---|---|---|---|---|
| 3C-AUTH-01 | PostgreSQL/runtime authority | none | COMPLETE | persistence | No longer current | Already completed. |
| 3C-AUTH-02 | KYC registry transition | AUTH-01 | COMPLETE | persistence, DocumentService | No longer current | Already completed. |
| 3C-AUTH-03 | Reporting authority | AUTH-01 | IMPLEMENTED, COMMIT BASELINE MISMATCH | persistence, reporting | Conditional | Code is present, but expected accepted commit is absent. |
| 3C-BASE-01 | Account/business/workspace contract | AUTH-01/02 | DEPENDENCY-SAFE NOW | tenant, membership, KYC | Yes | Can remain a bounded access contract, but has lower leverage than BASE-03. |
| 3C-BASE-02 | Entitlement contract | AUTH-01 | DEPENDENCY-SAFE NOW | plans, server gates, payment | Yes, conditionally | Must preserve payment and runtime entitlement authority. |
| 3C-BASE-03 | Shared action/idempotency contracts | AUTH-01/03 | DEPENDENCY-SAFE NOW, CONDITIONAL ON AUTH-03 ACCEPTANCE | persistence, reporting, lifecycle | Yes after AUTH-03 commit | Defines action intent, result, end state, idempotency and nonmutation without changing UI. |
| 3D-WEB-01 | Web navigation ownership | BASE | BLOCKED | page/action ownership | No | Must consume shared destinations and outcomes. |
| 3D-FLOW-01 | Customer termination | BASE | BLOCKED | customer/action contract | No | Add Customer end state depends on shared action semantics. |
| 3D-FLOW-02 | Vendor termination | BASE | BLOCKED | vendor/action contract | No | Add Vendor end state depends on shared action semantics. |
| 3D-FLOW-03 | Cross-process handoffs/forms | FLOW-01/02 | BLOCKED | lifecycle and navigation | No | Requires corrected object flows first. |
| 3D-SALES-01 | Invoice/credit/payment surfaces | BASE | BLOCKED | lifecycle, payment, accounting | No | Surface correction must not define new action semantics. |
| 3D-PUR-01 | PO/WO surfaces | BASE | BLOCKED | purchase lifecycle | No | Requires shared action/lifecycle outcomes. |
| 3D-ACCT-01 | Accounting ownership | AUTH-03 | DEPENDENCY-SAFE NOW, LOWER PRIORITY | accounting/reporting | Yes, conditionally | Could document surface ownership, but does not unlock all workflow actions. |
| 3E-PUR-01 | Vendor bills | AUTH/BASE | BLOCKED | purchase/action/accounting | No | Exposure must follow stable purchase actions. |
| 3E-PUR-02 | Expense capability | PUR-01/ACCT | BLOCKED | Vendor Bills, accounting, actions | No | BUILD package; risk of duplicate financial logic. |
| 3E-SALES-01 | Quotations | SALES-01 | BLOCKED | sales lifecycle, actions | No | Must be non-posting and explicitly convertible. |
| 3E-BANK-01 | Banking exposure | AUTH-03 | BLOCKED | reporting, banking actions | No | Matching and mutation boundaries still need shared action semantics. |
| 3E-DOC-01 | Bill/expense/quotation documents | capability packages | BLOCKED | workflows and DocumentService consumers | No | Later consumer package. |
| 3F-MOB-01 | Mobile parity | shared contracts | BLOCKED | action/lifecycle/page contracts | No | Mobile must consume shared semantics. |
| 3F-EAZY-01 | Eazy parity | shared contracts | BLOCKED | action/lifecycle contracts | No | Eazy must not invent workflow authority. |
| 3G-RETIRE-01 | Retirement gates | all replacements | BLOCKED | compatibility and runtime proof | No | Retirement is necessarily late. |

## Remaining Critical Remediation Items

| Concern | Owning package | Blocking dependencies | Executable now? |
|---|---|---|---|
| Shared action/idempotency and lifecycle outcomes | BASE-03 | AUTH-03 acceptance/commit | Yes, conditionally |
| Payment retry and financial-event action safety | BASE-03 / later financial package | shared action contract, provider evidence | Contract definition only |
| Invoice lifecycle surface preservation | 3D-SALES-01 | BASE-03 | No |
| PO/WO lifecycle surface preservation | 3D-PUR-01 | BASE-03 | No |
| Vendor/customer termination and return states | FLOW-01/FLOW-02 | BASE-03 | No |
| Accounting ownership/read-write separation | 3D-ACCT-01 | AUTH-03 | Conditionally, but not first |
| Expense workflow authority | 3E-PUR-02 | Vendor Bills, Accounting, BASE-03 | No |

AUTH-01, AUTH-02 and AUTH-03 remove the authority ambiguity. They do not define what a button must do after a successful command, where the user returns, or how retries remain nonduplicative. That gap is the next cross-cutting dependency.

## Dependency Graph Recalculation

The actual post-authority graph is:

```text
AUTH-01 + AUTH-02 + AUTH-03
              |
              v
      BASE-03 shared action,
      lifecycle and idempotency contracts
              |
      +-------+--------+----------------+
      v                v                v
 Web/customer/vendor  Sales/Purchases  Eazy/Mobile
      |                |
      v                v
 page ownership       Vendor Bills / Quotations / Expense
```

AUTH-03 is the reporting prerequisite for BASE-03. Once AUTH-03 is accepted and committed, BASE-03 has no unresolved hard predecessor in the package graph and can be implemented without moving pages or changing business routes.

## Dependency-Safe Candidates

### 1. 3C-BASE-03 — Shared action/idempotency contracts

Eligible after AUTH-03 acceptance and commit. It has the broadest downstream risk-reduction value and directly establishes the Add Vendor/Add Customer termination rules. It can be bounded to shared contract definitions, adapters/diagnostics where already supported, and tests; it must not rewire Web or Mobile.

### 2. 3C-BASE-01 — Account/business/workspace contract

Technically eligible after AUTH-01/AUTH-02. It is lower priority because access behavior is already enforced in server workspace helpers and it does not resolve incorrect action destinations.

### 3. 3C-BASE-02 — Entitlement contract

Technically eligible after AUTH-01. It is conditional because payment activation, KYC eligibility, and runtime entitlement gates must remain unchanged. It does not resolve lifecycle/action ambiguity.

### 4. 3D-ACCT-01 — Accounting ownership

Reporting prerequisites are present, but this is a surface/ownership correction rather than the shared primitive needed by Customer, Vendor, Invoice, PO/WO, Expense and Quotation actions.

## Deferred Candidates and Reasons

- Web structural work: deferred until shared action destinations and end states are stable.
- Mobile structural work: deferred until Web/shared business semantics are stable.
- Expense: deferred; it is a BUILD package requiring Vendor Bills, accounting, tax, banking, DocumentService and action contracts.
- Quotation: deferred; it requires a non-posting lifecycle and explicit conversion contract.
- Vendor Bills: deferred until purchase ownership and shared actions are stable.
- Banking: deferred until match/reconciliation mutations are represented by explicit actions.
- Reports UI: deferred; AUTH-03 established authority, not page ownership or navigation.
- KYC retirement: deferred until historical compatibility and runtime retirement gates pass.
- Eazy: deferred until shared domain action contracts exist.
- Runtime verification: not selected as the next implementation package; current limitations do not change the static dependency order.

## Selected Next Package

# NEXT PACKAGE

`3C-BASE-03 — Shared action/idempotency contracts`

## Why This Package Is First

It is the smallest remaining architectural primitive that converts authority decisions into safe user actions. It directly addresses the original defect class:

```text
Add Vendor
  -> validate
  -> create vendor
  -> persist vendor
  -> success result
  -> vendor list/detail
  -> END
```

It must not open Create Invoice, create an unrelated record, or leave the next destination implicit. The same contract can govern Add Customer, invoice draft/finalize, PO/WO issue, payment retry, quotation conversion and future Expense creation without moving any page in this package.

## Selected Package Dossier

- Package ID: `3C-BASE-03`
- Name: Shared action/idempotency contracts
- Objective: define reusable action intent, authority, result, success/failure state, return destination and retry/idempotency expectations.
- Why now: AUTH-01/02/03 have established persistence, KYC/document and reporting boundaries.
- Completed dependencies: AUTH-01, AUTH-02, AUTH-03 implementation; AUTH-03 must be accepted and committed first.
- Remaining non-blocking dependencies: runtime browser/mobile request tracing for later UI acceptance.
- Scope: shared contract model, safe server-facing metadata/diagnostics only where existing APIs support it, and focused lifecycle/action tests.
- Migration: none expected.
- Configuration: none expected.
- Dependencies: none expected.
- Web: no page movement or navigation rewrite.
- Mobile: no screen or route rewrite.
- Eazy: no command behavior change.
- Android: prohibited.
- Security: preserve authentication, role, entitlement and business-scope checks.
- Tenant isolation: every action result and idempotency key remains business-scoped.
- Accounting: preserve server accounting authority; no client-side posting.
- KYC: preserve registry/reviewer/payment gates.
- DocumentService: preserve preview/print/PDF nonmutation and document authority.
- Entitlements: preserve server-side plan/role gates.
- Reporting: consume AUTH-03 reporting boundaries; do not create report actions that mutate state.
- Lifecycle: explicitly distinguish create, draft, finalize, issue, archive, refund, reverse, convert, success and failure.
- Compatibility: existing routes and outcomes remain unchanged unless the package exposes a missing contract without changing behavior.
- Rollback: revert only the contract/diagnostic/test package; no data rollback is required.

## Expected Implementation Boundary

### EXPECTED

- A small shared action/lifecycle/idempotency contract module or the smallest existing service boundary that can own it.
- Focused BASE-03 tests.
- A BASE-03 completion report.

### POSSIBLE

- Narrow, additive metadata or helper changes in existing API services if required to test idempotency and end-state contracts.
- Existing API tests extended for Customer, Vendor, Invoice, PO/WO and payment retry outcomes.

### PROHIBITED

- Web or Mobile page files.
- Eazy command routing.
- Accounting, KYC, payment-provider, DocumentService or storage redesign.
- Database migrations, backfill, source cutover or new dependencies.
- Expense, Quotation, Vendor Bill or Banking surface implementation.
- Any change to `android/app/build.gradle`.

## Future Test Plan

- Focused: action intent/result/end-state and idempotency contracts.
- AUTH-01/02/03 regression: persistence, KYC/document and reporting authority tests.
- API: Add Customer, Add Vendor, invoice draft/finalize, PO/WO issue, payment retry and cross-business denial.
- Accounting: prove no duplicate journal/financial event and no client-side posting.
- KYC/document: prove actions do not bypass reviewer, paid gate or DocumentService authority.
- Web/Mobile: static and route regression only; no UI implementation in BASE-03.
- Tenant/security: Business A cannot execute or observe Business B action results.
- Entitlement/role: unauthorized actions remain denied server-side.
- Build/lint/mobile check/diff check: all required validation commands.

## Stop Conditions

Stop if implementation requires:

- AUTH-03 to be changed rather than committed/accepted;
- a second router or authority;
- a migration, backfill or persistence cutover;
- lifecycle or accounting redesign;
- simultaneous Web/Mobile/Eazy changes;
- payment, KYC, DocumentService, storage or entitlement redesign;
- unresolved tenant isolation;
- implementation of Expense, Quotation, Vendor Bills or Banking surfaces;
- a non-atomic multi-package change;
- modification of `android/app/build.gradle`.

## Future Acceptance Checklist

1. Only BASE-03 is implemented.
2. AUTH-01, AUTH-02 and AUTH-03 remain unchanged and green.
3. Each supported action has intent, authority, input, result, success, failure and return state.
4. Add Vendor terminates in vendor context and never opens invoice creation.
5. Add Customer terminates in customer context.
6. Invoice, PO/WO, payment and conversion actions preserve their existing lifecycle authority.
7. Retries do not duplicate records, payments or accounting events.
8. Tenant/business isolation remains enforced.
9. Role and entitlement checks remain server-authoritative.
10. Accounting, KYC, DocumentService, payment and storage semantics are unchanged.
11. No Web/Mobile/Eazy structural work is included.
12. No migration, backfill, dependency, Android or configuration change is included.
13. Focused and applicable regression tests pass.
14. `git diff --check` passes.
15. The final commit boundary is atomic and contains only BASE-03 files.

## Git State

No files were staged, committed or pushed. The only tracked modification remains the pre-existing Android change. AUTH-03 remains present in the working tree but its expected accepted commit was not found; this must be resolved before BASE-03 implementation begins.

## Final Verdict

The dependency graph selects exactly one next package, subject to the accepted AUTH-03 commit baseline being restored.

**PHASE 3C NEXT-PACKAGE GATE — ONE PACKAGE SELECTED**

**NEXT PACKAGE:** `3C-BASE-03 — Shared action/idempotency contracts`

Do not implement it during this selection gate.
