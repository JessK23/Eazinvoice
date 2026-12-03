# KYC-2F.24B — Restore Company KYC Dashboard Visibility

Status: `KYC-2F.24B PASS — LOCAL VISIBILITY DEFECT CORRECTED`

## Root cause

The Company KYC navigation entry and section were marked hidden by default. `dashboard.js` correctly checked `automatedCompanyKycEnabled()`, but `dashboard.html` never initialized `__EAZINVOICE_FLAGS__`. The standalone preview did initialize that flag, so the preview worked while the Dashboard remained hidden.

## Correction

`apps/web/dashboard.html` now initializes `EAZINVOICE_AUTOMATED_COMPANY_KYC` only when the page hostname is `localhost`, `127.0.0.1` or `::1`. Production and non-local hosts remain disabled. No API, database, permission, provider or KYC decision behavior was changed.

## Verification

- Served Dashboard contains the localhost-only flag bootstrap: PASS.
- Served Dashboard contains the Company KYC navigation entry: PASS.
- `npm run web:p22-check`: 32/32 PASS.
- `dashboard.js` and `company-kyc-wizard.js` syntax checks: PASS.
- `git diff --check`: no content errors; existing line-ending warnings only.

## Remaining runtime check

An authenticated Dashboard walkthrough is still required to confirm the visible navigation entry under the administrator session and verify selected-company authorization. No OTP was requested and no database or account data was changed during this phase.
