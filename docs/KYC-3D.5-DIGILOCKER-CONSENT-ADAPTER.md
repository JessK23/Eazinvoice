# KYC-3D.5 — DigiLocker Consent-Based Verification Adapter Foundation

## Result

**PASS — consent/callback foundation ready; live integration blocked.**

Added `apps/api/src/digilocker-provider-adapter.js`. It prepares an OAuth-style authorization and callback exchange without hard-coding live endpoints or making network calls.

## Safeguards

- Disabled by default; explicit client/credential references and redirect URI are required when enabled.
- Requires the existing KYC consent, user, case and selected-company scope.
- Requires caller-provided state and rejects callback state mismatch.
- Requires an authorization code; callback exchange is injected and provider-neutral.
- Normalizes returned evidence through KYC-3C and does not treat user-uploaded documents as provider verification.
- Production activation remains unavailable; no live provider call is made.

## Official readiness findings

DigiLocker’s official partner specification documents OAuth 2.0 authorization and user redirection/consent before accessing account data. Official terms require explicit informed consent and restrict caching or storing documents beyond permitted purposes. Partner registration, API credentials, testing/audit and go-live approval remain prerequisites.

Sources: [DigiLocker Authorized Partner API specification](https://img1.digitallocker.gov.in/assets/img/Digital%20Locker%20Authorized%20Partner%20API%20Specification%20v1.11.pdf), [DigiLocker terms of use](https://img1.digitallocker.gov.in/circulars/termsofuse/DigiLocker-Terms-of-Use-Requester-june-2025.pdf), [DigiLocker partner onboarding](https://api.apisetu.gov.in/).

## Tests

`tests/digilocker-provider-adapter.test.js`: 3/3 PASS. No network calls, credentials, database changes or provider activation were used.

## Remaining work

Complete requester onboarding, obtain sandbox credentials and exact current API specification, implement server-side authorization-code exchange/token handling, issuer/document selection and signed-document validation, then run PostgreSQL-backed end-to-end acceptance.
