# EazInvoice Option B Phase 2A

## Canonical Company Track Preparation

Status: design-only preparation. No SQL, migration manifest, database, role, grant or service was modified.

Classification: `EAZINVOICE_OPTION_B_PHASE_2A_CANONICAL_TRACK_PREPARED`

Stage 3 remains NO-GO.

## 1. Source files inspected

Primary database sources:

- `database/migration-manifest-026-034.json`
- `database/migrations/003_core_business_tables.sql`
- `database/migrations/012_canonical_business_identity.sql`
- `database/migrations/022_production_data_integrity_rls.sql`
- `database/migrations/025_accounting_authority_alignment.sql`
- `database/migrations/026_company_provisioning.sql`
- `database/migrations/027_company_bootstrap_authority.sql`
- `database/migrations/028_fix_bootstrap_provisioning_lookup.sql`
- `database/migrations/029_fix_bootstrap_missing_row.sql`
- `database/migrations/030_fix_bootstrap_update_ambiguity.sql`
- `database/migrations/031_fix_bootstrap_period_conflict.sql`
- `database/migrations/032_tenant_authorization_isolated_candidate.sql`
- `database/migrations/033_team_member_invitations_isolated_candidate.sql`
- `database/migrations/034_authoritative_sessions.sql`
- `database/migrations/035_global_security_audit.sql`
- `database/migrations/036_razorpay_provider_events.sql`
- `database/migrations/037_razorpay_provider_event_outcomes.sql`
- `database/migrations/038_payment_allocations.sql`
- `database/migrations/039_payment_allocation_company_integrity.sql`
- `database/migrations/040_payment_allocation_nonnull_ownership.sql`
- `database/migrations/041_payment_allocations_runtime_grants.sql`
- `database/migrations/042_kyc_authoritative_verification.sql`
- `database/migrations/043_global_state_service_role.sql`
- `database/migrations/044_accounting_integrity_reversals_reconciliation.sql`
- `database/migrations/053_startup_read_role.sql`

Safety and execution sources:

- `scripts/postgres-check.mjs`
- `scripts/migration-safety.mjs`
- `scripts/migration-preflight.mjs`
- `database/migration-tracks.json`
- `tests/migration-safety.test.js`

Application sources reviewed for compatibility:

- `apps/api/src/server.js`
- `apps/api/src/postgres-invoice-repository.js`
- `apps/api/src/postgres-kyc-decision-repository.js`
- tenant authorization, company provisioning, payment, allocation and accounting repository modules referenced by the API.

## 2. Canonical identity model

```text
user_id      individual account and User KYC owner
business_id  parent business, group or trust
company_id   distinct company workspace under one business
```

Required entities:

```text
eazinvoice_businesses
eazinvoice_companies
eazinvoice_business_memberships
eazinvoice_company_memberships
```

Required company properties:

- Independent primary key `company_id`.
- Required parent `business_id` foreign key.
- Lifecycle state such as `pending`, `active`, `suspended` and `closed`.
- Registration category, including main company, individual/freelancer and group/trust company.
- Creator/owner `user_id`.
- No equality constraint between `business_id` and `company_id`.

The main company is an ordinary company entity with its own `company_id`.

## 3. Membership and authorization model

Parent-business membership establishes membership in the organization, not automatic accounting access to every company.

Company membership contains:

```text
user_id
company_id
business_id
company_role
permissions
status
seat_reservation_id where applicable
```

The parent owner may administer companies but must select a company and establish a validated company authorization context before accessing company-owned accounting data.

Ordinary team members require active membership for the requested company. Company switching must invalidate or replace the prior company context before tenant SQL executes.

## 4. Ownership classification

| Domain | Ownership | Required scope |
|---|---|---|
| User account, sessions and User KYC | User-owned | `user_id` |
| Parent business and business settings | Parent-owned | `business_id` |
| Companies | Parent/child entity | `company_id`, `business_id` |
| Company memberships | Company-owned authorization | `company_id`, `user_id` |
| Customers and invoices | Company-owned | `company_id` |
| Vendors, bills and vendor payments | Company-owned | `company_id` |
| Payments, allocations, refunds and credits | Company-owned | `company_id` |
| Journals, periods and ledgers | Company-owned | `company_id` |
| Bank, cash and reconciliation records | Company-owned | `company_id` |
| Company KYC | Company-owned | `company_id` |
| Subscription entitlements | Company-specific entitlement | `company_id` |
| Product/plan catalogs | Global/system-owned | no tenant owner |
| Inter-company payment workflow | Cross-company workflow | source and destination `company_id` |
| Security audit | Event-dependent | `user_id`, optional `business_id` and `company_id` |

## 5. Team Member entitlements

The entitlement contract is per company:

| Plan | Additional active members per company |
|---|---:|
| Free | 0 |
| Standard | 0 |
| Pro | 2 |
| Business | 4 |

The owner is excluded from the additional-member allowance. Active memberships and valid pending invitations consume seats. Suspended members release seats immediately. Reactivation must revalidate authorization and capacity.

Invitation acceptance must atomically recognize an existing reservation and avoid double counting. Concurrent invitation and reactivation operations require row/advisory locking or an equivalent serializable contract.

Direct subscription downgrades are prohibited. Permitted transitions are Free → Standard/Pro/Business, Standard → Pro/Business, Pro → Business, and Business renewal. Business, Pro and Standard cannot transition directly to a lower plan. No downgrade-related seat reduction, company removal or accounting-data transformation is permitted. Subscription expiry and failed renewal do not automatically downgrade or terminate an account; expired-account access and grace-period behavior require separate approval.

## 6. KYC separation

User KYC remains Account Settings data owned by `user_id`.

Company KYC requires `company_id` and, for consistency, `business_id`. Documents, cases, provider attempts, decisions and effective status must all remain company-scoped.

Relevant current sources:

- `database/migrations/042_kyc_authoritative_verification.sql` uses user/business scope and requires compatibility review.
- `database/migrations/052_trusted_kyc_decision_authority_candidate.sql` remains candidate-only and is business-scoped.
- `apps/api/src/postgres-kyc-decision-repository.js` requires a company-aware contract before activation.

Company A verification must never satisfy Company B merely because both share a parent business.

## 7. Accounting ownership requirements

Required company-scoped relationships include:

- `invoices(company_id, customer_id)` → `customers(company_id, id)`.
- `payment_allocations(company_id, payment_id)` → `payments(company_id, id)`.
- `payment_allocations(company_id, invoice_id)` → `invoices(company_id, id)`.
- Refunds and credit notes to same-company source records.
- Bills and vendor payments to same-company vendors and bills.
- Journals and entries to same-company periods, accounts and ledgers.
- Bank and cash transactions to same-company accounts.
- Reconciliation records to same-company bank/cash ledgers.

`business_id` may remain as a parent consistency attribute, but it must not replace `company_id` for company-owned integrity.

Inter-company payments require a separate workflow with source company, destination company, explicit authorization, idempotency, settlement state, reversal reference and audit trail. Ordinary allocations remain same-company only.

## 8. Migration disposition

Existing migration files and checksums remain unchanged. No new migration number is allocated here.

| Migration | Disposition for Option B |
|---|---|
| `026_company_provisioning.sql` | Supersede through corrected company foundation; do not execute unchanged |
| `027_company_bootstrap_authority.sql` | Block; identifier-collapse behavior is incompatible |
| `028–031` | Defer with 027 until bootstrap compatibility is redesigned |
| `032_tenant_authorization_isolated_candidate.sql` | Supersede; capability/RLS must include `company_id` |
| `033_team_member_invitations_isolated_candidate.sql` | Defer until company membership and seat contract exists |
| `034_authoritative_sessions.sql` | Retain only after session/company context compatibility review |
| `035_global_security_audit.sql` | Review separately; preserve specialized audit boundary |
| `036–037` | Review provider-event ownership and idempotency; no automatic inclusion |
| `038_payment_allocations.sql` | Supersede or remediate for company ownership |
| `039_payment_allocation_company_integrity.sql` | Block unchanged; business-only composite keys are insufficient |
| `040–041` | Defer with corrected allocation ownership and runtime grants |
| `042_kyc_authoritative_verification.sql` | Supersede or remediate for separate User/Company KYC |
| `043_global_state_service_role.sql` | Review as a specialized global-state boundary |
| `044_accounting_integrity_reversals_reconciliation.sql` | Review after company accounting ownership is established |
| `053_startup_read_role.sql` | Separate startup-read operation; never a tenant-runtime substitute |
| `046–052` | Remain excluded unless individually reconciled and separately approved |

Databases beyond migration 025 require a separate transition design. They must not be silently redirected to this track.

## 9. Corrected Option B dependency graph

```text
verified baseline 025
  -> canonical companies and memberships
  -> historical ownership audit and exception report
  -> application dual business/company context
  -> company capability contract
  -> company RLS and FORCE RLS
  -> company accounting constraints
  -> User KYC / Company KYC separation
  -> team-member entitlement enforcement
  -> specialized role and startup-read verification
  -> PostgreSQL 17 disposable acceptance
```

No company-scoped RLS may activate before application compatibility. No legacy business-only path may continue authorizing company-owned records during transition.

## 10. Transaction contract

The current manifest contains explicit transaction control in multiple migrations, including `026`, `027`, `032`, `033`, `038`, `039`, `040`, `041`, `043`, `044` and `053`.

Therefore:

- Historical SQL must not be externally wrapped without compatibility approval.
- New corrected migrations must declare their transaction owner.
- A migration and its ledger record should be atomic where PostgreSQL semantics permit.
- If a migration commits internally or uses incompatible operations, it must be a separate controlled operation with explicit recovery evidence.
- Failed or uncertain migration execution must not be retried automatically.
- The current safety layer must continue rejecting unresolved transaction compatibility.

## 11. Historical ownership audit specification

The future read-only audit must identify:

- Null or missing `company_id`.
- Null or missing `business_id`.
- Business/company mismatches.
- Duplicate or ambiguous company identities.
- Memberships without valid companies.
- Invoice/customer cross-company references.
- Payment/allocation mismatches.
- Vendor/bill and journal/period mismatches.
- Bank/cash/reconciliation mismatches.
- KYC rows that cannot be classified as User KYC or Company KYC.
- Pending invitations or memberships exceeding per-company limits.

Ambiguous rows must be reported for manual resolution. No default-company assignment, company merge or ledger merge is permitted.

## 12. Application compatibility requirements

The following areas require implementation review before any corrected track is executable:

- `apps/api/src/server.js`: explicit company selection and route authorization.
- `apps/api/src/postgres-invoice-repository.js`: company-scoped writes and composite customer integrity.
- Payment and allocation repositories: same-company ownership and explicit inter-company workflow.
- Company provisioning: distinct business and company identifiers.
- Team invitation and membership services: per-company reservations and seat locking.
- Capability issuance and transaction context: `user_id`, `business_id`, `company_id`, expiry and revocation.
- `apps/api/src/postgres-kyc-decision-repository.js`: separate User/Company KYC contracts.
- Pool lifecycle helpers: no stale company context after reuse or failure.

## 13. Proposed future design artifacts

No migration number is allocated here. Future artifacts should use owner-approved descriptive names until a migration number is separately assigned, for example:

- `canonical-company-foundation-design.sql` — design artifact only, not executable.
- `company-ownership-backfill-design.sql` — design artifact only, not executable.
- `company-capability-rls-design.sql` — design artifact only, not executable.
- `company-accounting-integrity-design.sql` — design artifact only, not executable.
- `user-company-kyc-separation-design.sql` — design artifact only, not executable.

These names are placeholders for review, not migration files and not manifest entries.

## 14. Approval gates

Separate approval is required for:

1. Canonical company and membership schema.
2. Historical ownership read-only audit.
3. Treatment of each incompatible migration.
4. Application dual-context changes.
5. Company-scoped capability and RLS changes.
6. Accounting composite constraints.
7. User KYC/Company KYC separation.
8. Per-company subscription downgrade behavior.
9. Inter-company payment workflow.
10. Any new migration numbering or manifest change.
11. Role/grant changes.
12. Disposable PostgreSQL 17 execution.

## 15. Preserved execution lockout

The following remain incomplete and intentionally block operational execution:

- Independently protected trust anchor.
- Full mocked database-state executor acceptance.
- Historical ledger checksum/provenance verification.
- Live PostgreSQL identity, TLS and role verification.
- Same-session identity, lock and execution verification.
- Transaction compatibility acceptance against PostgreSQL.
- Backup restoration and recovery testing.
- Disposable PostgreSQL 17 acceptance.

No bypass, operational approval, trust-anchor provisioning or database operation is authorized by this preparation.
