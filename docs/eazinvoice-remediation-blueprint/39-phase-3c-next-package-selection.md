# Phase 3C — Post-3C.6 Next-Package Selection Gate

## Verdict

**PHASE 3C NEXT-PACKAGE GATE — ONE PACKAGE SELECTED**

Selected next implementation package: **3D-ACCT-01 — Accounting ownership**.

This is a read-only selection decision. No production implementation, staging, commit, or push was performed by this gate.

## 1. Baseline and repository integrity

The repository was inspected at the requested committed baseline:

| Check | Result |
|---|---|
| Branch | `main` |
| `HEAD` | `bda000fabb31890fc9864eaf58f242b8ec1699ca` |
| `origin/main` | `bda000fabb31890fc9864eaf58f242b8ec1699ca` |
| Latest commit | `feat(purchases): expose vendor bill workflow` |
| Staged files | None |
| Pre-existing tracked change | `android/app/build.gradle` remains untouched |
| Untracked architecture/audit material | Remains untouched |

The Vendor Bill commit contains exactly the approved five files: the centralized API adapter, Web dashboard HTML and JavaScript, the 3C.6 completion report, and the Vendor Bill Web test.

## 2. Committed foundation now treated as fact

The accepted sequence is:

`AUTH-01 → AUTH-02 → AUTH-03 → BASE-03 → WEB-01 → PUR-01 Vendor Bill exposure`

The completed foundation establishes persistence/authority diagnostics, KYC registry authority, reporting authority, shared action/idempotency descriptions, Web ownership corrections for Customer and Vendor, and a dedicated Vendor Bills Web surface. It does not establish a standalone Expense domain, quotation domain, or final Accounting page ownership.

## 3. Independent Vendor Bill verification

The committed 3C.6 implementation is consistent with the existing backend contract:

- `client.js` adds thin calls for `GET /vendor-bills`, `POST /vendor-bills`, `GET /vendor-bills/:id`, `PATCH /vendor-bills/:id`, and `POST /vendor-bills/:id/payments`.
- `dashboard.html` exposes Vendor Bills under Purchases with a dedicated `vendor-bills` surface.
- `dashboard.js` creates and lists bills through the API adapter, displays backend totals/status/payment state, and limits draft editing to the existing supported fields.
- The backend already owns Vendor Bill validation, business/vendor authorization, status rules, accounting posting, payment authority, and payment idempotency.
- The Web implementation does not create a second payable, accounting, payment, or document engine.

The remaining Vendor Bill limitation is runtime verification, not a reason to reopen the package: browser execution, live route checks, payment/idempotency behavior, and deployed persistence behavior remain in the runtime register.

## 4. Expense readiness assessment

**Expense readiness: CONDITIONAL, not selected for immediate implementation.**

The repository has reusable primitives:

- accounting chart/journal/financial-event and posting authority;
- bank accounts, statement lines, matching, and reconciliation;
- GST/TDS/compliance services;
- DocumentService;
- business/workspace authorization, entitlements, reporting, and idempotency infrastructure.

However, the repository does not currently contain a dedicated `/expenses` route, Expense persistence entity, Expense store methods, executable Expense API client methods, dedicated Web workflow, or executable action-contract entry point. The current `expense.create` declaration is planned/unavailable. Existing expense amounts are primarily Vendor Bill/accounting/report projections, including the current expense summary derived from posted purchase records.

Therefore Expense is not a mere Vendor Bill label. A future `3E-PUR-02` package must define or confirm the minimum direct-expense entity and lifecycle, then add only that missing slice. It must distinguish:

- direct expense: paid or linked through bank/cash and posted through existing accounting authority;
- Vendor Bill: AP payable that can remain outstanding and be paid later.

The unresolved Accounting ownership boundary is a prerequisite because the Expense package must reuse posting/reporting authority without creating a competing payable or ledger path. Banking and document consumers also remain relevant dependencies. No Expense migration is justified by the current evidence.

## 5. Quotation readiness assessment

**Quotation readiness: BLOCKED for immediate implementation.**

No dedicated quotation route, model, persistence, lifecycle, or executable API workflow was found. The current action declaration is planned and the Web surface is disabled/“coming later”. Quotation therefore requires a genuine BUILD slice, not exposure of an existing capability. It also depends on the Sales surface contract and must define non-posting `draft → accepted → converted` semantics before implementation. Conversion must explicitly create an Invoice draft and must not finalize or post an invoice implicitly.

## 6. Remaining Web and ownership prerequisite

**A remaining Web prerequisite exists: Accounting/Reports ownership separation.**

The current `dashboard.html` contains a broad Accounting surface with ledger, books, periods, journals, opening balances, banking signals, and governance actions, while Reports is also a dynamic dashboard surface. The Accounting page still describes itself as a read-only view derived from invoices, PO/WO records, and payments, and Web report configuration still describes the Expense report as expenses from created PO/WO records. At the same time, the backend exposes separate `/accounting/*`, `/reports/*`, `/reports/summary`, and `/reports/expense-summary` authorities.

This is an ownership/presentation conflict, not evidence that the backend accounting engine should be replaced. It should be resolved before a direct Expense workflow is built so that:

- Accounting owns books, ledger, journal, periods, opening balances, and year-end governance;
- Reports owns read-only projections, summaries, drilldowns, and exports;
- Banking owns reconciliation and explicit bank matching;
- Dashboard/Command Center owns summaries and links only;
- Expense consumes these authorities and does not post from the browser.

## 7. Candidate classification

| Package | Classification | Reason |
|---|---|---|
| `3C-BASE-01` | DEPENDENCY-SAFE BUT LOWER PRIORITY | Authority exists; remaining work is not the highest-value blocker for Expense/Accounting. |
| `3C-BASE-02` | DEPENDENCY-SAFE BUT LOWER PRIORITY | Entitlement authority and server gates already exist; no immediate blocker found. |
| `3D-FLOW-01` | ALREADY SATISFIED | Static Customer terminal behavior and ownership correction are present; runtime RV-03 remains. |
| `3D-FLOW-02` | ALREADY SATISFIED | Static Vendor terminal behavior and ownership correction are present; runtime RV-03 remains. |
| `3D-FLOW-03` | DEFERRED | Cross-process handoffs should follow runtime confirmation and the remaining page-ownership work. |
| `3D-SALES-01` | DEPENDENCY-SAFE BUT LOWER PRIORITY | Existing invoice/credit/payment capabilities are substantial; remaining risk is verification and surface refinement. |
| `3D-PUR-01` | DEFERRED | PO/WO capability exists; runtime lifecycle verification remains, but it is not the highest-value dependency. |
| `3D-ACCT-01` | READY | AUTH-03 is complete, accounting authority exists, and the remaining defect is a bounded ownership/separation problem. |
| `3E-PUR-01` | ALREADY SATISFIED | Vendor Bill Web exposure is committed at `bda000f`. |
| `3E-PUR-02` | CONDITIONAL / DEPENDENCY-SAFE BUT LOWER PRIORITY | Reusable primitives exist, but the direct-expense entity/lifecycle and Accounting boundary are not yet settled. |
| `3E-SALES-01` | BLOCKED | No quotation capability was found; it requires a new non-posting domain slice and depends on Sales. |
| `3E-BANK-01` | DEPENDENCY-SAFE BUT LOWER PRIORITY | Backend banking/reconciliation primitives exist, but runtime match-mutation verification remains and Accounting ownership should be clarified first. |
| `3E-DOC-01` | DEFERRED | Bill/expense/quotation document consumers depend on the corresponding workflow capability decisions. |
| `3F-MOB-01` | BLOCKED | Mobile parity must follow stable Web/shared workflow contracts and the unresolved Expense/Quotation contracts. |
| `3F-EAZY-01` | BLOCKED | Eazy parity must follow stable shared domain/action contracts. |
| `3G-RETIRE-01` | BLOCKED | Retirement requires replacement, caller, data, and runtime proof for all relevant surfaces. |

## 8. Serious shortlist

1. **3D-ACCT-01 — Accounting ownership** — ready, cross-cutting prerequisite for Expense and Banking.
2. **3E-PUR-02 — Expense capability** — valuable and potentially reusable, but conditional until Accounting ownership and direct-expense semantics are bounded.
3. **3E-BANK-01 — Banking exposure** — backend capability exists, but reconciliation mutation and Accounting ownership still need confirmation.
4. **3D-SALES-01 — Invoice/credit/payment surfaces** — dependency-safe, but less urgent because core capabilities already exist and the major remaining gap is verification/surface refinement.
5. **3E-SALES-01 — Quotations** — high-value but not dependency-safe for immediate implementation because it is a genuine new domain slice.

## 9. Selected package and boundary

### Selected package

**3D-ACCT-01 — Accounting ownership**

### Why this is the next package

It is the first dependency-safe package that resolves a cross-cutting architectural conflict rather than adding another financial workflow on top of an unresolved surface boundary. It directly unlocks the safe design of Expense, reduces ambiguity for Banking, and keeps Reports from becoming a second accounting authority.

### Proposed implementation boundary for the later package

- Correct Accounting/Reports/Dashboard surface ownership and labels.
- Map existing Accounting and Reports actions to their existing backend routes.
- Preserve server-side authorization, period controls, journal validation, accounting posting, and reporting projection behavior.
- Remove stale presentation claims that treat PO/WO or dashboard mirrors as the accounting source where the current backend contract says otherwise.
- Add focused ownership/route/nonmutation tests.

Explicitly out of scope:

- PostgreSQL cutover or migration;
- accounting engine redesign or chart-of-accounts rewrite;
- Expense or Quotation implementation;
- Banking redesign;
- Mobile/Eazy changes;
- client-side journal or posting logic;
- data backfill or retirement.

### Reused authority and expected impact

The package should reuse AUTH-03 reporting authority, the existing accounting service/store methods, existing Accounting and Reports API routes, BASE-03 action semantics, workspace/business authorization, and existing entitlement gates. Expected blast radius is limited to the Web ownership/presentation layer, centralized API mappings only where already needed, focused tests, and documentation.

No migration is expected. Runtime verification is required for Accounting/Reports navigation, permissions, period-close/readiness behavior, report-source behavior, tenant isolation, and preservation of accounting/report results.

## 10. Final selection statement

**PHASE 3C NEXT-PACKAGE GATE — ONE PACKAGE SELECTED**

Selected package: **3D-ACCT-01 — Accounting ownership**.

Expense is not rejected; it is deliberately deferred until the Accounting ownership boundary is explicit. Quotation is not selected because the repository confirms it is a genuine BUILD package rather than an existing capability awaiting exposure.
