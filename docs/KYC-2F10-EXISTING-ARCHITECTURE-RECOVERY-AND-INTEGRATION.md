# KYC-2F.10 — Existing Architecture Recovery and Integration Plan

Status: PARTIAL — EXISTING DESIGN OR IMPLEMENTATION GAPS

## Recovered product architecture

The repository documents and implements these principles:

- KYC belongs to the Business/company boundary, not the generic dashboard shell.
- Upload is distinct from submit, review, verification and subscription activation.
- Subscription entitlement and KYC eligibility are separate authorities.
- Company operations are scoped by an explicit `businessId` and workspace authorization.
- Group companies require separate company records and should not inherit KYC approval automatically.

Primary references:

- `docs/eazinvoice-target-architecture/14-kyc-subscription-architecture.md`
- `docs/eazinvoice-target-architecture/19-tier-role-entitlement-matrix.md`
- `docs/eazinvoice-current-state-audit/09-kyc-profile-subscription-map.md`
- `docs/eazinvoice-current-state-audit/19-current-conflict-register.md`

## Existing implementation inventory

| Area | Source | Status |
|---|---|---|
| Company/workspace authorization | `apps/api/src/index.js`, `postgres-identity-repository.js` | Implemented, mixed JSON/PostgreSQL paths |
| KYC document authority | `apps/api/src/kyc-document-authority.js`, `document-service.js` | Implemented and tested |
| KYC upload | `server.js` `/kyc/documents` | Implemented; registry-backed with compatibility metadata |
| Manual review | `server.js` `/admin/kyc-review` and `admin.js` | Implemented; administrator-driven |
| KYC lifecycle normalization | `server.js` `kycLifecycleStatus()` | Implemented for legacy/company fields |
| Paid-feature gate | `server.js` `evaluatePaidSubscriptionKycState()` | Implemented; KYC and subscription checked separately |
| Automated PostgreSQL foundation | `kyc-persistence-service.js` and KYC fixture | Isolated only; not application-integrated |

## Dashboard and API flow

The dashboard displays the selected company's KYC fields (`dashboard.js`), while the API remains authoritative. Upload and company-save paths write registry references and derive legacy-compatible metadata. Admin review changes `kycStatus` and `reviewStatus` through the review route.

The automated service currently has no production route integration. It must be connected after company authorization and before any current-verification/feature decision is consumed.

## Lifecycle reconciliation

| Existing application state | Automated foundation | Integration note |
|---|---|---|
| not submitted | not_started | compatible |
| submitted/pending review | consent/evidence processing | distinct workflow; do not equate with verified |
| approved/verified | finalized approved | must require current valid evidence |
| rejected | rejected/exception review | preserve manual decision semantics |
| material identity change | pending re-verification | existing `shouldReevaluateVerifiedKyc()` supports a compatibility signal |
| post-approval evidence invalidation | no complete application state | D07 integration remains missing |

## Legacy scoping risks

The repository contains legacy fallback paths that require continued review:

- `server.js` admin review uses `api.listCompanies()` and needs runtime confirmation that the authenticated admin scope is appropriate.
- `index.js` contains JSON-store workspace resolution alongside PostgreSQL identity resolution.
- Company KYC values remain in company records while registry documents are authoritative for document identity.
- The current-state audit records a representation conflict between registry references and legacy document arrays.

No `companies[0]` fallback was treated as safe. Any path that silently selects a company must be tested or changed in a later authorized implementation phase.

## Required integration sequence

1. Reuse `resolveAuthorizedBusiness()` for the selected canonical `businessId`.
2. Add an application adapter that authorizes before establishing KYC RLS context.
3. Map automated verification results to a current-verification state without rewriting historical manual decisions.
4. Make the feature gate read the selected company's current authoritative KYC state and independently check subscription entitlement.
5. Preserve manual review as the exception path until provider and policy approvals exist.
6. Resolve registry/legacy reconciliation and post-approval re-evaluation before enabling automated approval.

## Missing decisions and blockers

- Automated KYC is not integrated into production routes or the dashboard.
- Post-finalization evidence invalidation needs an application re-evaluation state.
- Compliance-admin company scope is undefined and remains disabled.
- Provider onboarding, consent, retention and legal policy remain external gates.
- Runtime verification is required for every legacy workspace path identified above.

No feature gates, production routes, migrations, subscriptions or financial data were changed during this recovery phase.
