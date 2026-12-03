# KYC-2F.23 — Development Company KYC Dashboard Preview

Status: `KYC-2F.23 PARTIAL — PREVIEW IMPLEMENTED, VALIDATION INCOMPLETE`

## What changed

- Added a Company KYC entry to the selected-company Dashboard navigation.
- Added PAN, GSTIN, MCA CIN/LLPIN, Udyam and final-review cards.
- Added current-step locking and mock verification progress in the preview shell.
- Kept the preview hidden unless a server-supplied feature flag is true and the host is localhost/127.0.0.1/::1.
- Preserved the existing manual KYC/admin workflow and subscription behavior.

Changed files:

- `apps/web/dashboard.html`
- `apps/web/dashboard.js`
- `apps/web/company-kyc-wizard.js`

## Local preview

The preview requires a local development server to explicitly supply:

```js
globalThis.__EAZINVOICE_FLAGS__ = { EAZINVOICE_AUTOMATED_COMPANY_KYC: true };
```

The flag must be injected by the local server/test fixture before the dashboard module loads. It is not read from a URL parameter or browser storage. Open `/apps/web/dashboard.html`, select a company, then choose `Company KYC · Development preview`.

The screen uses synthetic responses and labels them as mock-only. It is not a real PAN/GST/MCA/Udyam verification and does not persist an approval or unlock production features.

## Validation

- Existing KYC focused suite: **17/17 PASS**.
- Dashboard and wizard syntax checks: PASS.
- `git diff --check`: PASS.
- A visual browser review was not performed in this run.
- Live Dashboard/API integration, canonical acceptance and production-equivalent identity RLS were not promoted.

## Limitations and blockers

- Preview button handling is development-only and does not replace the server orchestration path.
- No live DigiLocker, PAN, GST, MCA or Udyam providers are connected.
- Canonical runner remains unresolved; last confirmed baseline is `24 PASS / 0 FAIL / 21 BLOCKED`.
- Full identity/membership RLS and remaining concurrency acceptance remain open.

Production automated KYC remains `NO-GO`.
