# EazInvoice Option B — Phase 2B.4 Accounting Ownership Foundation

Status: `EAZINVOICE_OPTION_B_PHASE_2B4_ACCOUNTING_OWNERSHIP_OFFLINE_READY`

## Scope and safeguards

This phase adds only design drafts, an unimported supporting contract, offline tests and this report. No migration SQL, manifest, database, role, grant, RLS policy, financial data or application startup path was changed. The Phase 1C-R2 migration execution lockout remains intact.

## Artifacts

- `database/design/company-accounting-ownership-DRAFT-NOT-EXECUTABLE.sql` — canonical ownership and composite-reference requirements.
- `database/design/company-accounting-integrity-DRAFT-NOT-EXECUTABLE.sql` — financial integrity, idempotency and concurrency contract.
- `database/design/historical-accounting-ownership-audit-DRAFT-NOT-EXECUTABLE.sql` — read-only audit specification; no query is executed.
- `apps/api/src/company-accounting-integrity-contract.js` — pure offline validation helpers, not imported by startup/routes.
- `tests/option-b-phase-2b4.test.js` — synthetic behavioral and isolation tests.

Inspected prior artifacts: the Phase 2B.1–2B.3 drafts/contracts/reports, migration manifest, migrations 003, 012, 022, 025–032, 036–044 and 046–050, and accounting/KYC repository modules. Historical migrations and the manifest were preserved byte-for-byte.

## Canonical ownership and baseline inventory

`user_id` is the individual; `business_id` is the parent; `company_id` is the independent company workspace. Company-owned financial records require a valid `(business_id, company_id)` relationship. Parent membership is not accounting authorization. The draft intentionally does not claim that every baseline-025 table is already compatible.

| Domain | Required classification | Ownership requirement | Baseline/compatibility note |
|---|---|---|---|
| users, user KYC, sessions | user/global | user_id; global security records use explicit system ownership | Existing migrations require compatibility review |
| businesses, business memberships | parent-business | business_id + user_id | Parent administration only |
| companies, company memberships/entitlements | company | company_id + business_id | Phase 2B.1/2B.2 drafts |
| customers, invoices, vendors, bills | company | company_id + business_id and same-company references | Existing repositories include company_id inconsistently |
| payments, allocations, refunds, reversals | company/specialized workflow | same-company ordinary references; explicit inter-company reference otherwise | Migrations 038–044 require compatibility review |
| journals, periods, accounts, ledgers | company | company-scoped period/account/journal graph | Posting authority and balance rules remain live-deferred |
| bank/cash/reconciliation | company | same-company source relationships | No balance recalculation here |
| subscriptions/entitlements | parent + company projection | billing authority plus per-company projection | Limits: Free/Standard 0, Pro 2, Business 4 additional members |
| Company KYC | company | company_id | Phase 2B.5 dependency; 042/052 are not assumed sufficient |
| User KYC | user | user_id | Must not be inherited by another company |
| inter-company payment | specialized cross-company workflow | source/destination company IDs, explicit authorization, audit/idempotency | Not activated |

## Integrity and authorization contract

Future implementation must use composite same-company references for invoice/customer, bill/vendor, payment/allocation, payment/invoice, credit-note/source, refund/payment, reversal/source, journal/period/account, bank/cash and reconciliation relationships. Ownership is immutable in ordinary operations; ambiguous historical ownership is blocked, not defaulted or merged. No destructive accounting-history cascade is permitted.

Financial operations require authenticated user, selected company, valid parent relationship, active membership or validated owner authority, company-specific operation capability, open period where applicable, and transaction-local context. Raw GUC values are not proof. Allocations require same-company ownership, positive bounded amount and an idempotency key. Future authoritative posting must be atomic and balanced; uncertain commits must not be blindly retried.

Inter-company payments are a separate workflow: source/destination companies, explicit authorization, amount/currency, idempotency identity, settlement/reversal state and audit references. They must not expose the counterparty ledger, invoices, customers or bank accounts, and ordinary allocations remain same-company only.

## Historical audit and migration dependency plan

The read-only audit must classify missing, conflicting, ambiguous, orphaned, collapsed, duplicate and invalid ownership; legitimate inter-company workflow is distinct. No automatic company assignment, email inference, ownership merge or backfill is permitted. Constraints requiring backfill must remain unvalidated and blocked from operational traffic until separately approved and validated.

Dependency order is: baseline-025 inventory → canonical company identity → explicit historical mapping → membership/entitlement → company authorization → accounting constraints/immutability → company-scoped RLS/FORCE RLS → application compatibility → Company KYC separation → acceptance. Migrations 027, 032, 039 and 042 remain compatibility blockers under the current track; candidates 046–050 remain excluded and are not silently adopted. No migration number or manifest entry is allocated here.

## 75-item offline acceptance traceability

| Items | Evidence category | Result |
|---|---|---|
| 1–8 canonical ownership and immutability | Executed offline behavioral tests + documented design contract | PASS offline; PostgreSQL enforcement deferred |
| 9–23 same-company financial relationships | Executed synthetic same/cross-company contract tests + structural draft validation | PASS contract; live constraints deferred |
| 24–36 integrity, idempotency, concurrency and balances | Documented design contract | DEFERRED to application/PostgreSQL acceptance |
| 37–44 capability, context, membership and admin boundaries | Executed offline behavioral tests + Phase 2B.3 contract | PASS offline; live RLS deferred |
| 45–53 historical audit and no-backfill rules | Structural audit draft + documented design contract | PASS design; audit execution/backfill deferred |
| 54–59 inter-company boundaries | Executed offline workflow contract tests + documented design contract | PASS boundary; execution deferred |
| 60–64 subscription/fresh-account lifecycle | Existing Phase 2A/2B.2 contract inspection | PASS preserved contract; lifecycle runtime deferred |
| 65–75 operational safety | Structural checks and source inspection | PASS for repository-only scope; live controls deferred |

Items 31, 33–36 and 58 require disposable PostgreSQL/application concurrency tests before runtime acceptance. Items 70–75 are explicitly not live claims.

## Offline results

Run the focused test file, syntax checks and `git diff --check` after implementation. Expected acceptance is 8 tests passing in `tests/option-b-phase-2b4.test.js`; no PostgreSQL connection, SQL execution or startup import occurs. The existing Phase 2B.1–2B.3 tests remain required regression coverage.

## Remaining blockers and gates

1. Review and approve the draft schema against actual baseline-025 columns.
2. Perform a separately authorized read-only historical ownership audit.
3. Approve a forward-only remediation track without editing applied migration history.
4. Verify roles, grants, RLS/FORCE RLS, transaction-local authorization and ledger state in disposable PostgreSQL 17.
5. Complete Phase 2B.5 independent User KYC/Company KYC design and acceptance.
6. Complete application repository integration only after schema and authorization contracts are approved.

Stage 3 remains NO-GO. No operational capability issuance, RLS activation, financial backfill, migration execution or inter-company payment execution is authorized.
