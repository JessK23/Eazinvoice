# KYC-3D.4 — Udyam Online Verification Adapter Foundation

## Result

**PASS — specification-independent foundation ready; live integration blocked.**

Added `apps/api/src/udyam-provider-adapter.js`, compatible with the KYC-3C contract. It accepts a Udyam Registration Number, requires explicit consent and company scope, and delegates only through injected transport.

## Safeguards

- Disabled by default; explicit provider configuration is required.
- Validates the official 19-character Udyam registration shape before transport.
- Requires consent, case identity, authenticated user context and selected-company scope.
- Normalizes outcomes/errors and strips raw payloads through KYC-3C.
- Production rejects synthetic/provider activation by returning unavailable.
- Does not treat an identifier alone as proof of company representative authority or final KYC approval.

## Official readiness findings

The official Udyam portal documents the 19-digit Udyam Registration Number format and online verification/login flow. It also documents consent and identity inputs used in registration. These materials do not establish an authorized EazInvoice API endpoint, credentials or sandbox contract, so live integration remains an external dependency.

Sources: [Udyam login/verification](https://udyamregistration.gov.in/Udyam_Login.aspx), [official Udyam application](https://udyamregistration.gov.in/PrintUdyamApplication.aspx), [Udyam application form](https://udyamregistration.gov.in/docs/UdyamApplication.pdf).

## Tests

`tests/udyam-provider-adapter.test.js`: 3/3 PASS. No network calls, credentials, database changes or provider activation were used.

## Remaining work

Confirm an authorized Udyam data-access route or provider, sandbox/API specification, credentials, consent/retention basis and response mapping. Then add provider-specific tests and PostgreSQL-backed end-to-end acceptance.
