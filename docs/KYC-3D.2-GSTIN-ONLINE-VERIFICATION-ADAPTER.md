# KYC-3D.2 — GSTIN Online Verification Adapter Foundation

## Result

**PASS — specification-independent foundation ready; live integration blocked.**

The repository already had GSTIN profile capture and structural/checksum validation, but no provider adapter. Added `apps/api/src/gstin-provider-adapter.js`, compatible with the KYC-3C provider contract.

## Implemented safeguards

- Disabled by default; enabled mode requires an explicit provider name, endpoint, credential reference and timeout.
- Uses injected transport only; no endpoint or response schema is invented.
- Requires consent, authenticated user context, case identity and explicit company scope through the shared contract.
- Validates GSTIN format/checksum before transport invocation.
- Normalizes provider outcomes and errors, strips raw payloads, and rejects synthetic success in production.
- Keeps applicability decisions in the existing company orchestration layer; the adapter verifies only a supplied GSTIN.

## Official readiness findings

GSTN materials document taxpayer lookup by GSTIN and the information available from the GST Portal, while GSTN states that API access is delivered through approved GSP/API arrangements. They do not provide an authorized EazInvoice endpoint or credentials, so live integration remains an external onboarding dependency.

Sources: [GST taxpayer search guidance](https://tutorial.gst.gov.in/downloads/news/welcome_kit_for_new_taxpyers.pdf), [GSTN GSP ecosystem](https://gstn.org.in/gsp-ecosystem), [GSTN GSP implementation framework](https://www.gstn.org.in/assets/mainDashboard/Pdf/GSP_Implementation_Framework_V_3.0.pdf).

## Tests

`tests/gstin-provider-adapter.test.js`: 3/3 PASS. No network calls, credentials, database changes or provider activation were used.

## Remaining work

Obtain an authorized GSTN/GSP provider relationship, sandbox specifications, credentials, consent/retention approval and exact response mapping. Then add provider-specific contract tests and PostgreSQL-backed end-to-end acceptance.
