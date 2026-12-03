# KYC-3D.3 — MCA Company and LLP Online Verification Adapter Foundation

## Result

**PASS — specification-independent foundation ready; live integration blocked.**

Added `apps/api/src/mca-provider-adapter.js`, using the KYC-3C contract for company/LLP checks by CIN or LLPIN. The adapter is disabled by default and uses injected transport only.

## Safeguards

- Explicit provider configuration and credential reference; no hard-coded endpoint.
- Requires consent, case identity, authenticated user context and selected-company scope.
- Validates CIN/LLPIN shape before any provider transport call.
- Normalizes outcomes/errors and removes raw payloads through the shared contract.
- Production rejects synthetic/provider activation by returning unavailable.
- Does not decide entity applicability or treat a registration identifier as proof of representative authority; those remain orchestration and authorization concerns.

## Official readiness findings

MCA's official material confirms that Company/LLP Master Data can be viewed using CIN/FCRN or LLPIN/FLLPIN. It does not establish an authorized public EazInvoice API endpoint, credentials, or sandbox contract. Live integration therefore remains an external onboarding/specification dependency.

Sources: [MCA21 Master Data help](https://www.mca.gov.in/Ministry/pdf/MCAV2Release2_Help.pdf), [MCA Company/LLP search](https://mca.gov.in/content/mca/global/en/mca/fo-llp-services/company-llp-name-search.html), [MCA official portal](https://mca.gov.in/content/mca/global/en/home.html).

## Tests

`tests/mca-provider-adapter.test.js`: 3/3 PASS. No network calls, credentials, database changes or provider activation were used.

## Remaining work

Confirm an authorized MCA data-access provider, sandbox/API specification, credentials, consent/retention basis, legal terms and response mapping. Then add provider-specific tests and PostgreSQL-backed end-to-end acceptance.
