# EazInvoice — KYC-2F.27A Manual KYC Approval and Override Security Audit

## Scope and outcome

This was a read-only repository audit. No application code, database, role, authentication setting, migration, provider, financial record, or subscription was changed.

**Result: KYC-2F.27A AUDIT COMPLETE — MANUAL APPROVAL BYPASS CONFIRMED**

The repository contains a reachable manual approval path that can set a company to `kycStatus: verified` and `reviewStatus: approved` without requiring successful authoritative online verification. This conflicts with the approved policy that only successful online verification may approve KYC or unlock KYC-dependent services.

Production automated KYC remains **NO-GO**.

## Confirmed manual paths

| Path | Source | Finding | Risk |
|---|---|---|---|
| Approve company KYC | `apps/api/src/server.js`, PATCH `/admin/kyc-review/:companyId?action=approve` | Calls `api.updateCompanyKyc()` with `kycStatus: "verified"` and `reviewStatus: "approved"`; no authoritative provider evidence, consent, current-state, or applicable-check validation is performed in this route. | **High — confirmed approval bypass** |
| Reject company KYC | Same PATCH route with `action=reject` | Manual rejection is supported and persisted. It does not approve KYC, but it is a manual exception/lifecycle path that must be reconciled with the online-verification-only policy. | Medium / policy decision |
| Admin review UI | `apps/web/admin.js`, `ensureKycReviewDialog()` | Renders an **Approve** button and submits the manual approval request with a reviewer note. | **High — reachable UI for bypass** |
| Permission delegation | `apps/web/admin.js`, `setAdminUserPermissions()` | The admin UI can grant the `kyc-review` permission. | **High — expands approval authority** |
| Authority check | `apps/api/src/server.js`, `hasKycReviewAuthority()` | Allows the configured admin or a user carrying `kyc-review` to use the review route. | **High — not company-scoped in the reviewed route** |
| Configured-admin defaults | `apps/api/src/server.js`, `adminPermissionsForEmail()` | Configured admins receive `kyc-review` among their default permissions. | **High — platform admin implies review authority** |

The route defaults `action` to `approve` and does not use a strict allowlist before applying its approve/reject ternary. Unsupported action handling should be explicitly rejected during remediation rather than interpreted as a valid state transition.

## Existing automated path

The automated persistence/finalization path is materially different. The inspected KYC foundation requires consent, current eligible evidence, mandatory checks and serialized persistence before accepting an automated decision. The lifecycle integration also fails closed unless the current state is `VERIFIED` and the selected company matches the record company.

Those controls do not protect the legacy admin PATCH route because that route writes the legacy company status directly. The existence of a secure automated path therefore does not neutralize the manual bypass.

## Feature-gate and status dependencies

The following gates were inspected:

- `apps/api/src/kyc-lifecycle-integration.js` — requires selected-company scope, active entitlement and current `VERIFIED` state; otherwise returns `KYC_VERIFICATION_REQUIRED`.
- `apps/api/src/profile-requirements.js` — reports `kyc_verification_required` when a KYC-dependent feature lacks verified KYC.
- `apps/api/src/server.js` — subscription and paid-feature evaluation uses the company’s normalized legacy `kycStatus`/`reviewStatus` values and returns `KYC_VERIFICATION_REQUIRED` when verification is absent.
- `apps/web/subscription.js` — also interprets `verified`/`approved` status client-side. This is presentation logic, not a security boundary.

Because the manual endpoint can write the same legacy status consumed by these gates, a manual approval can unlock dependent behavior even without authoritative online evidence. Backend checks must be changed to use the authoritative current verification state and evidence/decision provenance during KYC-2F.27B.

The audit also found company-specific lifecycle code, but the legacy admin review route receives a `companyId` and checks broad review authority rather than demonstrating an explicit company-scoped compliance authorization decision. This is an additional authorization gap, not evidence that cross-company access has already been exploited.

## History and audit preservation

Existing review notes, review timestamps, legacy documents, provider evidence, consent records and historical decisions must not be deleted or rewritten as part of remediation. Existing historical manual records should be classified transparently if needed; they must not be relabeled as successful online verification after the fact.

The audit did not authorize or perform a data migration. Any future migration must preserve immutable historical decisions and establish provenance for automated versus human/system-originated events.

## Test and evidence inventory

The repository contains API tests that explicitly exercise the manual path and assert that approval changes a company to `verified`, including `tests/api.test.js` around lines 3487, 4687, 4927, 5056, 5161, 5252 and 5280. Other tests assert that pending or rejected states produce `KYC_VERIFICATION_REQUIRED`.

These tests demonstrate reachability of the legacy behavior; they do not establish compliance with the new online-verification-only policy. No production or live-provider test was run in this audit.

## Confirmed versus unconfirmed findings

### Confirmed

1. An authorized configured admin or holder of `kyc-review` can invoke the manual review endpoint.
2. The approve action directly persists `verified/approved` status.
3. The route does not itself require authoritative provider evidence, valid consent, or completion of all applicable online checks.
4. The admin UI exposes the approval action.
5. The status is consumed by feature/subscription gate logic.

### Not established by this audit

1. Whether every downstream endpoint relies solely on the legacy status.
2. Whether a particular real company has been manually approved through this path.
3. Whether cross-company disclosure is exploitable through the admin route in production.
4. Whether the legacy `.bak` server file is loaded at runtime.
5. Whether the current Dashboard/API integration has already activated any live provider.

## KYC-2F.27B implementation plan

Implementation authorization is not included in this audit. The next phase should:

1. Remove or disable the manual transition to `verified/approved` from the admin route.
2. Keep review/read/document capabilities only if they are separately authorized and company-scoped.
3. Treat rejection, exception and override semantics as an explicit product-policy decision; do not silently replace manual approval with another manual exception path.
4. Make automated finalization the only approval transition, using the existing provider-evidence, consent, mandatory-check and transaction safeguards.
5. Make backend feature gates consult authoritative current verification state and provenance, not a mutable legacy status alone.
6. Remove automatic `kyc-review` approval authority from platform-admin defaults unless a separately approved company-scoped authorization contract exists.
7. Add strict action validation and fail closed on unsupported actions.
8. Preserve historical records and record actor/provenance metadata without rewriting history.

Required acceptance coverage should include:

- configured admin cannot approve;
- ordinary user cannot approve;
- a `kyc-review` permission cannot bypass online verification;
- no client-supplied actor or company context can authorize approval;
- missing, expired, withdrawn or invalid evidence blocks approval;
- contradictory, replayed and late callbacks cannot approve;
- successful authoritative online checks can finalize automatically;
- Company A and Company B remain isolated;
- existing historical review records remain readable and immutable;
- all KYC-dependent backend services remain blocked until current authoritative verification is valid.

## Files and sources inspected

- `apps/api/src/server.js`
- `apps/api/src/client.js`
- `apps/api/src/index.js`
- `apps/api/src/store.js`
- `apps/api/src/kyc-lifecycle-integration.js`
- `apps/api/src/profile-requirements.js`
- `apps/api/src/kyc-persistence-service.js`
- `apps/api/src/kyc-automation-foundation.js`
- `apps/web/admin.js`
- `apps/web/subscription.js`
- `apps/web/company-kyc-preview.html`
- `apps/web/company-kyc-wizard.js`
- `apps/web/dashboard.js`
- `tests/api.test.js`
- `tests/kyc-automation-foundation.test.js`
- `tests/kyc-lifecycle-integration.test.js`

## Files changed

Only this audit document was created:

`docs/KYC-2F.27A-MANUAL-KYC-APPROVAL-SECURITY-AUDIT.md`

No runtime code or data was changed.
