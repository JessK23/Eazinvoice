# EazInvoice — KYC-3A Foundational Architecture and Provider Readiness Audit

## Overall outcome

**PARTIALLY READY — provider-independent foundation is substantial; real-provider connectivity and end-to-end application integration are not ready.**

Production automated KYC remains **NO-GO**.

## Evidence classification

| Area | Code exists | Works in focused tests | Live/runtime status |
|---|---:|---:|---|
| Provider-independent state machine | Yes | Yes | PostgreSQL persistence separately accepted in prior phases |
| Consent, expiry and withdrawal | Yes | Yes | Provider-integrated runtime still pending |
| Evidence and immutable decisions | Yes | Yes | HTTP application-gate runtime remains incomplete |
| Company authorization/RLS | Yes | Yes | D02 isolated acceptance reported 11/11 PASS |
| PAN-first company orchestration | Yes | Yes | Uses mock provider only |
| Company KYC UI/tab | Yes | Yes | Browser preview verified; production provider flow absent |
| Feature gating | Yes | Focused policy tests pass | Full HTTP gate runtime blocked in KYC-2F.27I |
| DigiLocker | No live adapter found | No | Requester onboarding, OAuth/callback and retrieval missing |
| PAN provider | No live adapter found | No | Credentials, request/response mapping and sandbox acceptance missing |
| GSTIN provider | No live adapter found | No | Provider contract and applicability integration missing |
| MCA provider | No adapter found | No | CIN/LLPIN source and matching policy missing |
| Udyam provider | No adapter found | No | Applicability and provider contract missing |

## Existing foundation

- `apps/api/src/kyc-automation-foundation.js` provides case states, consent validity, provider-independent outcomes, fail-closed decision logic, audit redaction and test-only mock providers.
- `apps/api/src/kyc-persistence-service.js` provides server-authorized PostgreSQL transactions, RLS-scoped reads/writes, provider-event idempotency, evidence invalidation, current verification state, immutable decisions and rollback behavior.
- `apps/api/src/kyc-company-orchestration.js` provides PAN-first ordering and conditional GSTIN/MCA/Udyam applicability, but currently accepts a provider adapter supplied by the caller and is not a live-provider implementation.
- `apps/web/company-kyc-wizard.js` and `apps/web/company-kyc.html` provide the development wizard and selected-company context. The visible flow explicitly uses mock verification and is disabled outside the approved local feature flag.
- `apps/web/company-kyc-preview.html` explicitly states that synthetic verification cannot approve production KYC or unlock subscriptions.
- The feature-gate remediation requires authoritative current state, valid evidence, valid consent, online-provider provenance and no manual override.

## Focused verification executed

The following focused suites passed:

- KYC foundation, orchestration, persistence and navigation: **22/22 PASS**.
- Syntax checks for foundation, orchestration and wizard: PASS.

These results prove isolated behavior only. They do not prove government-provider connectivity, sandbox credentials, callback authentication, production retention policy or complete HTTP application-gate runtime.

## Missing or incomplete provider components

### DigiLocker

Missing: Requester onboarding evidence, OAuth authorization/callback adapter, state/nonce handling, token protection, document retrieval, consent-to-case binding, provider event verification and sandbox acceptance.

### PAN

Missing: approved provider contract, credential storage/rotation, request signing, response validation, identity matching, evidence hash/provenance and provider failure/replay handling.

### GSTIN

Missing: authorized API adapter, active-registration semantics, company matching, applicability policy, mismatch handling and callback/event integration.

### MCA

Missing: authorized CIN/LLPIN source, entity/representative matching, status semantics, response provenance and error policy.

### Udyam

Missing: authorized source, applicability rules, registration-status semantics and evidence lifecycle integration.

## Security and integration gaps before provider work

1. Complete KYC-2F.27I with a real authenticated HTTP runner against disposable PostgreSQL; the existing offline runner is not sufficient.
2. Wire the authoritative PostgreSQL snapshot through every KYC-dependent backend gate and prove it with restricted runtime roles.
3. Define one provider adapter contract covering request, consent, callback authentication, idempotency, evidence, expiry and failure outcomes.
4. Keep manual approval disabled; only successful authoritative online verification may finalize KYC.
5. Establish provider-specific legal, consent, retention and access approvals before live credentials are used.

## Smallest practical next phase

Build a provider-neutral `OnlineKycProvider` contract and a sandbox-only PAN adapter stub/test double, without live credentials. Then complete the authenticated PostgreSQL HTTP gate runner. DigiLocker onboarding and real provider integration should follow only after those boundaries are accepted.

## Files inspected

- `apps/api/src/kyc-automation-foundation.js`
- `apps/api/src/kyc-company-orchestration.js`
- `apps/api/src/kyc-persistence-service.js`
- `apps/api/src/kyc-authorization-adapter.js`
- `apps/api/src/kyc-lifecycle-integration.js`
- `apps/api/src/profile-requirements.js`
- `apps/api/src/server.js`
- `apps/web/company-kyc-wizard.js`
- `apps/web/company-kyc.html`
- `apps/web/company-kyc-preview.html`
- `docs/KYC-2F20B-FRONTEND-AND-PROVIDER-INTEGRATION-AUDIT.md`
- `docs/eazinvoice-target-architecture/14-kyc-subscription-architecture.md`
- KYC-focused tests and acceptance scripts under `tests/` and `scripts/`

No files other than this audit report were changed.
