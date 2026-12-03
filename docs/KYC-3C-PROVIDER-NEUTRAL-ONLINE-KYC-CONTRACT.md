# EazInvoice — KYC-3C Provider-Neutral Online KYC Contract

## Result

**KYC-3C PASS — provider-neutral contract implemented and offline validated.**

No provider credentials, network calls, government-service access, migration, database, or production configuration was used.

## Contract

Added `apps/api/src/online-kyc-provider-contract.js` with:

- versioned request contract;
- supported check types: PAN, GSTIN, MCA, Udyam and DigiLocker;
- explicit `userId`, `businessId`, `caseId`, consent reference and idempotency key;
- normalized outcomes: verified, mismatch, not found, unavailable, expired, consent required/withdrawn and provider error;
- provider reference, evidence reference/hash, timestamps and expiry;
- provider error normalization with retryability;
- adapter factory with declared check support;
- case/company/check scope matching;
- raw provider payload exclusion from normalized results.

The contract is provider-neutral and does not itself approve KYC. Results must still pass the existing consent, evidence, current-state and authoritative decision pipeline.

## Verification

- Provider contract tests: **4/4 PASS**.
- Existing KYC foundation and orchestration tests: **11/11 PASS**.
- Combined focused result: **15/15 PASS**.
- Syntax and `git diff --check`: PASS.

## Remaining work

Provider-specific adapters remain unimplemented. Each adapter will require its own approved contract, credentials, consent terms, callback authentication, sandbox/runtime tests, retention policy and legal/provider approval. The live PostgreSQL HTTP acceptance also remains pending.

## Files changed

- `apps/api/src/online-kyc-provider-contract.js`
- `tests/online-kyc-provider-contract.test.js`
- `docs/KYC-3C-PROVIDER-NEUTRAL-ONLINE-KYC-CONTRACT.md`
