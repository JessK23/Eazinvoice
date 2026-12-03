# KYC-2F.21 — Sequential Company KYC Wizard

Status: `KYC-2F.21 ISOLATED WIZARD IMPLEMENTED — FEATURE DISABLED`

## Scope

This slice adds a provider-neutral, mock-only orchestration layer and an isolated Dashboard wizard shell. It does not activate automated KYC, alter production routes, add migrations, or remove the existing manual review workflow.

## Files changed

- `apps/api/src/kyc-company-orchestration.js` — server-side, explicitly authorized step planning and mock-provider orchestration.
- `apps/web/company-kyc-wizard.js` — feature-gated wizard controller.
- `apps/web/company-kyc.html` — reusable wizard markup; not linked into live navigation by this slice.
- `tests/kyc-company-orchestration.test.js` — entity applicability, feature flag, selected-company authorization, persistence hand-off and mock outcome tests.

## Workflow

PAN is first. GSTIN, MCA CIN/LLPIN and Udyam are conditionally applicable by entity type; the final assessment is last. The backend rejects direct future-step invocation and requires consent before a provider call.

The current applicability table is deliberately conservative. Any policy requiring a different mandatory check must be approved before changing it. A mock outcome is evidence for test flow only and cannot itself unlock production features. When supplied with the existing persistence interface, the orchestrator records provider events and verified evidence; it does not create a second store.

## Security and lifecycle

Every orchestration call resolves the explicitly requested `businessId` through the existing server authorization adapter. The frontend does not establish authorization or completion. Existing persistence/lifecycle rules remain authoritative for consent, evidence invalidation, manual-decision precedence and current verification state.

The UI is disabled unless `globalThis.__EAZINVOICE_FLAGS__.EAZINVOICE_AUTOMATED_COMPANY_KYC === true`; no production default or public mock endpoint is introduced.

## Verification

The focused orchestration tests cover PAN-first ordering, conditional applicability, disabled-by-default behavior, explicit company context, persistence hand-off and mock outcome labeling. Run:

```text
node --test tests/kyc-company-orchestration.test.js tests/kyc-lifecycle-integration.test.js tests/kyc-persistence-service.test.js
node --check apps/api/src/kyc-company-orchestration.js
node --check apps/web/company-kyc-wizard.js
git diff --check
```

The 17 focused tests in the selected KYC suites pass. Disposable PostgreSQL execution of the complete workflow was not performed in this slice, so canonical promotion was not attempted. The current reported canonical baseline remains `24 PASS / 0 FAIL / 21 BLOCKED`; no D-series case is promoted by this slice.

## Remaining blockers

- Live DigiLocker/PAN/GST/MCA/Udyam provider authorization and credentials are not available or activated.
- Entity-specific legal/compliance applicability and retention policy decisions remain external dependencies.
- The wizard is not connected to production Dashboard/API navigation.
- PostgreSQL runtime and canonical acceptance for this new orchestration seam remain pending.

Production automated KYC remains `NO-GO`.
