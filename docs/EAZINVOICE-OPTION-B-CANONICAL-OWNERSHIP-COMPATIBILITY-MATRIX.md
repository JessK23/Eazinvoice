# Canonical ownership compatibility matrix — R4.3.2-D

This is a repository-only candidate review. It does not assert that pending migrations ran, that columns exist in a live database, or that historical ownership is known.

| Table/resource | Historical source | Canonical class | Required ownership | Candidate disposition | RLS activation |
|---|---|---|---|---|---|
| users | 003 | User-owned | `user_id` | preserve; User KYC is independent | locked |
| businesses/business profiles | 012/003 | Parent-business-owned | `business_id` | preserve parent authority only | locked |
| companies | 026/candidate canonical | Company-owned identity | `company_id`, `business_id` | canonical candidate | locked |
| business/company memberships | 005/033/candidate membership | Authorization infrastructure | paired IDs | canonical membership candidate | locked |
| customers, vendors | 003/012 | Company-owned | `company_id`, `business_id` | ownership-column candidate; mapping required | locked |
| invoices, invoice items | 003 | Company-owned | `company_id`, `business_id` | ownership-column candidate; composite FK requires exact keys | locked |
| payments, allocations, reversals, refunds | 003/017/038 | Company-owned; inter-company is explicit workflow | paired company IDs | ownership and allocation candidates | locked |
| vendor bills, purchase orders/items | 003/015 | Company-owned | paired company IDs | ownership candidate; source-column audit required | locked |
| periods, journals, ledger entries/accounts | 008/025 | Company-owned | paired company IDs | ownership candidate; accounting policy preserved | locked |
| bank/cash/reconciliation | later source/candidate artifacts | Company-owned | paired company IDs | applicability requires source/live verification | locked |
| company entitlements/invitations/seats | candidate | Company-owned authorization | paired IDs | existing candidate units | locked |
| User KYC | candidate/042 compatibility | User-owned | `user_id` | separate candidate schema | locked |
| Company KYC | candidate/052 compatibility | Company-owned | paired company IDs | separate candidate schema | locked |
| audit/security/session tables | 001/034/035/043 | Global or security authority | explicit authority scope | preserve specialized controls | locked |
| KYC authority cases/decisions | 042/052 | Specialized authority | explicit user/company scope | compatibility audit required | locked |

No `company_id = business_id` invariant is introduced. No historical row is assigned an owner by this package.

## Exact R2 gap classification

- A — missing implementation: historical company resources do not have a complete, source-verified company-column/relationship unit; this package adds the locked candidate inventory and guarded structural preparation.
- B — dependency gap: R4.3.2 policy candidates depended on ownership columns without a complete table-by-table dependency contract.
- C — incompatibility: legacy 027/032/039/042 assumptions remain blocked and are not edited.
- D — live-only: historical mappings, nullable-column population, constraint validation, RLS compilation and effective privileges require separately authorized PostgreSQL work.

## RLS matrix rule

Company-owned tables require transaction-bound `eazinvoice_current_company_authorized(company_id,business_id,operation)` predicates for SELECT/INSERT/UPDATE and deny-by-default DELETE unless a reviewed operation exists. Parent-business membership alone is insufficient. Tables without verified ownership columns remain activation-locked.

## Review package

The source review inventory is at `docs/EAZINVOICE-OPTION-B-GATE-2B-A-REMEDIATION-R4-3-2-D-SOURCE-REVIEW-PACKAGE.md`.

The complete individually generated source inventory is `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-SCHEMA-INVENTORY.md`. Structural activation remains locked pending exact column, key, foreign-key and historical mapping reconciliation.
