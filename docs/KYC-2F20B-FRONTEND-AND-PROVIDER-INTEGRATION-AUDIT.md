# KYC-2F.20B — Frontend, Sequential Workflow and Provider Integration Audit

Status: `KYC-2F.20B AUDIT COMPLETE — IMPLEMENTATION ROADMAP READY`

## Executive summary

The repository contains an existing business-profile surface and a separate admin manual KYC review queue, plus a provider-independent automated KYC foundation. It does **not** contain an implemented Company KYC sequential verification wizard or live integration between the automated PostgreSQL KYC service and the frontend.

The current user-facing flow collects profile PAN/GST fields and saves business data. The admin flow exposes manual Approve/Reject controls and document review. PAN/GST/MCA/Udyam/DigiLocker provider verification adapters and sequential step unlocking were not found in the inspected application code.

## Current feature matrix

| Feature | Status | Existing files | Missing work |
|---|---|---|---|
| Company KYC Dashboard tab | PARTIAL | `apps/web/dashboard.html`, `apps/web/dashboard.js` | Dedicated selected-company KYC wizard and persisted current-state display |
| Self KYC separation | PARTIAL | `apps/web/access.html`, `apps/web/access.js` | Explicit self/company verification workflow |
| Entity-type selection | IMPLEMENTED for profile data | `apps/web/access.html`, `apps/web/access.js` | Applicable-step policy engine |
| PAN verification | NOT IMPLEMENTED as provider verification | Profile PAN fields in `apps/web/access.html`; backend profile routes | Authorized provider call, matching, evidence and step state |
| GSTIN verification | NOT IMPLEMENTED as provider verification | GST fields/profile readiness in `apps/web` | Applicability and authorized verification |
| MCA verification | NOT FOUND | — | CIN/LLPIN provider adapter and policy |
| Udyam verification | NOT FOUND | — | Applicability and authorized adapter |
| DigiLocker | NOT FOUND | — | Requester onboarding, consent, callback and retrieval |
| Sequential unlocking | NOT IMPLEMENTED | No wizard component found | Step state, locking, retry and resume |
| Consent handling | IMPLEMENTED in isolated service | `apps/api/src/kyc-persistence-service.js` | Frontend/provider consent integration |
| Provider callbacks | PARTIAL/mock foundation | `kyc-persistence-service.js`, provider-event repository | Live authenticated provider callbacks |
| Save/resume | PARTIAL for ordinary profile fields | `access.js` | Persisted wizard progress |
| Verification status display | PARTIAL/manual status | `apps/web/admin.js`, dashboard status fields | Current PostgreSQL verification projection in user UI |
| Final automated approval | IMPLEMENTED in isolated service | `apps/api/src/kyc-persistence-service.js` | Live route integration and provider evidence |
| Manual exception review | IMPLEMENTED legacy admin flow | `apps/web/admin.js`, admin API | Reconcile with automated precedence and scoped reviewer model |
| Re-evaluation | IMPLEMENTED isolated PostgreSQL foundation | KYC-2F.14/2F.19 service and fixture | Live feature-gate integration |
| Company isolation | IMPLEMENTED/acceptance evidence | identity repository, KYC service, RLS fixture | Full production identity-RLS equivalence |
| Feature gating | IMPLEMENTED legacy/subscription gates; isolated KYC gate | `kyc-lifecycle-integration.js`, `dashboard.js` | Read persisted current state in live routes |
| Canonical acceptance | PARTIAL | `scripts/kyc-postgres-security-acceptance.mjs` | Runner recovery and D01/D02 canonical completion |

## Existing frontend and route findings

- `apps/web/access.html` exposes Profile and Business / Entity Profile forms, including PAN and GSTIN fields. This is profile capture, not sequential verification.
- `apps/web/access.js` submits profile/company data through ordinary profile/company endpoints. No provider verification initiation or step state was found.
- `apps/web/dashboard.html` and `apps/web/dashboard.js` provide the selected business workspace and a KYC-related readiness/status surface, but no Company KYC wizard or provider-step screens were found.
- `apps/web/admin.html` and `apps/web/admin.js` implement a manual KYC queue, document preview and explicit Approve/Reject actions.
- `apps/api/src/kyc-persistence-service.js`, `kyc-authorization-adapter.js`, `kyc-lifecycle-integration.js` and `kyc-automation-foundation.js` are isolated backend foundations; the inspected frontend does not call them.
- `apps/api/src/kyc-document-authority.js` and document services support registry/document handling, but do not establish electronic PAN/GST/MCA/Udyam verification.

## Sequential workflow assessment

The approved sequence—PAN, applicable GSTIN, applicable MCA, applicable Udyam, final verification—is not implemented as a frontend state machine. Current profile forms can expose multiple fields at once, and format/data capture is not proof of provider verification. No applicable-step policy, locked future-step UI, provider result screen, correction/retry flow or final server-side wizard orchestration was found.

The backend foundation can represent consent, evidence, provider events, decisions, current verification and re-evaluation. It still needs an application-facing orchestration layer that determines applicable steps and prevents final approval until every mandatory step is verified.

## Provider readiness

| Provider | Repository finding | Required dependency |
|---|---|---|
| DigiLocker | No live Requester adapter/callback found | Requester onboarding, consent, OAuth/callback credentials and supported-document contract |
| PAN | PAN fields and validation/profile data only; no verified provider flow found | Authorized PAN API, credentials, matching and contractual approval |
| GSTIN | GST fields and readiness indicators only | Authorized GST verification API and applicability policy |
| MCA | No integration found | Authorized CIN/LLPIN source and entity matching policy |
| Udyam | No integration found | Authorized source/eligible digital record and applicability policy |

No provider secrets were inspected or exposed. Mock KYC providers in the isolated foundation must not be described as live integrations.

## Recommended screen flow

1. Selected-company KYC overview with current state and entitlement-independent status.
2. Entity details and applicable-step determination.
3. PAN consent and verification.
4. GSTIN verification or justified Not Applicable outcome.
5. MCA verification for applicable companies/LLPs.
6. Udyam verification where applicable.
7. Final verification summary and server-side decision status.
8. Correction/retry screen.
9. Manual-review/exception status.
10. Re-evaluation screen showing invalidated evidence and required replacement verification.

DigiLocker consent/authorization should be embedded only in steps supported by the approved provider contract; it must not be treated as universally mandatory.

## Remaining 21 blocked cases

- A03, A06–A14, A16: application/security workflows requiring frontend orchestration, backend integration, feature-gate wiring and application-level tests.
- B01–B05: provider, legal, consent, retention and production-integration dependencies.
- D01–D04, D09: authorization/RLS, consent/evidence and company-scoped audit requirements; D07/D08/D10 are already canonical PASS in the reported isolated runner, while D01/D02 canonical recovery remains incomplete.

## Recommended implementation sequence

1. Repair canonical runner completion and finish D01/D02 identity-RLS dependency assessment.
2. Define the applicable-step policy and persist wizard progress behind a disabled feature flag.
3. Add selected-company Company KYC UI, reusing existing dashboard/workspace context.
4. Add backend orchestration over the existing authorization adapter and persistence service.
5. Add mock-provider step acceptance and negative/cross-company tests.
6. Obtain DigiLocker/provider approvals and integrate real adapters one at a time.
7. Connect persisted current verification to live feature gates only after runtime acceptance.
8. Prepare production migrations and controlled application integration under separate approval.

## Explicit conclusions

- Company KYC Dashboard tab: **No dedicated sequential Company KYC tab found; existing dashboard/profile/status surfaces are partial.**
- Existing frontend connected to automated KYC: **No.**
- Sequential verification wizard: **Not implemented.**
- Existing verification steps: **Profile PAN/GST data capture only; no verified PAN/GST/MCA/Udyam step found.**
- Provider integrations: **Provider-independent/mock foundation only; no live DigiLocker, PAN, GST, MCA or Udyam integration found.**
- Next build: **selected-company sequential wizard, backend orchestration, progress/state mapping and provider-neutral acceptance.**
- External access required: **DigiLocker Requester approval and credentials; authorized PAN/GST/MCA/Udyam provider contracts, credentials, sandbox access, consent terms and retention/legal approvals.**

## Exact files inspected

`apps/web/access.html`, `apps/web/access.js`, `apps/web/dashboard.html`, `apps/web/dashboard.js`, `apps/web/admin.html`, `apps/web/admin.js`, `apps/api/src/kyc-persistence-service.js`, `apps/api/src/kyc-authorization-adapter.js`, `apps/api/src/kyc-lifecycle-integration.js`, `apps/api/src/kyc-automation-foundation.js`, `apps/api/src/kyc-document-authority.js`, `apps/api/src/postgres-identity-repository.js`, and the KYC-2F architecture/acceptance documents listed in the request.

This was a read-only audit. No application code, schema, production configuration, provider credentials or live data was changed. Production automated KYC remains NO-GO.
