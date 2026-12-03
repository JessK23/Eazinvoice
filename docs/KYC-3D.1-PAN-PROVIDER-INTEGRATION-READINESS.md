# EazInvoice — KYC-3D.1 PAN Provider Integration Readiness

## Result

**KYC-3D.1 PASS — specification-independent PAN adapter foundation ready; live provider integration remains blocked pending onboarding and credentials.**

Production automated KYC remains **NO-GO**.

## Existing architecture

- `kyc-company-orchestration.js` already makes PAN the first applicable company step.
- `online-kyc-provider-contract.js` supplies scoped requests, consent references, idempotency, normalized outcomes and evidence provenance.
- `kyc-persistence-service.js` records provider events/evidence through authorized PostgreSQL transactions.
- User and Company KYC remain separate through authenticated subject/company context; an individual PAN result is not treated as company registration evidence.

## Adapter foundation added

`apps/api/src/pan-provider-adapter.js` provides:

- disabled-by-default configuration;
- explicit provider name, endpoint, credential reference and timeout validation;
- injected transport only, so no undocumented network endpoint was fabricated;
- PAN format validation without logging the PAN;
- consent, case and business scope requirements;
- KYC-3C result normalization and evidence provenance;
- provider timeout/error handling through the neutral contract;
- production rejection of synthetic provider success;
- no raw provider payload return.

## Official provider findings

The Income Tax Department states that external agencies can request access to its PAN Verification Webservice; the published service description identifies PAN, name, date of birth and gender as verifiable fields. [Income Tax Department — External Agency / PAN Verification Webservice](https://www.incometax.gov.in/iec/foportal/central-state-government-approved-undertaking-agency)

The Protean technical integration document describes an authorized PAN verification API and states that registration and a digital signing certificate are prerequisites for integration testing. It also documents separate UAT and production endpoints and signed JSON requests. [Protean PAN Verification API Integration Document](https://www.protean-tinpan.com/downloads/online-pan-verification/downloads/PAN%20Verification%20API%20Integration%20document%20V1.2.pdf)

These sources establish that onboarding, authorization and signing credentials are prerequisites. They do not authorize EazInvoice to use the service, and no live endpoint or response schema has been hard-coded from assumptions.

## Offline verification

- PAN adapter tests: **3/3 PASS**.
- Existing KYC foundation, orchestration and provider-contract tests: **15/15 PASS**.
- Combined focused result: **18/18 PASS**.
- Syntax and `git diff --check`: PASS.
- No external network request made.

## External dependencies before sandbox integration

1. Select and contract with an eligible PAN provider or obtain approved ITD/Protean external-agency access.
2. Obtain sandbox/UAT credentials and signing-certificate requirements through the provider’s approved process.
3. Confirm the final request/response schema, matching fields, status mappings, rate limits and commercial terms.
4. Approve consent wording, retention period, evidence handling and provider data-processing terms.
5. Add provider-specific transport and sandbox tests only after the official specification and credentials are available.

## Files changed

- `apps/api/src/pan-provider-adapter.js`
- `tests/pan-provider-adapter.test.js`
- `docs/KYC-3D.1-PAN-PROVIDER-INTEGRATION-READINESS.md`

No credentials were created or stored. No provider account, database, migration, application configuration or production system was changed.
