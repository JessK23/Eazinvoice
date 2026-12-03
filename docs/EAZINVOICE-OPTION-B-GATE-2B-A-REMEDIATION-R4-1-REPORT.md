# Gate 2B-A Remediation R4.1 — Database Authority Boundary

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R4_1_PARTIAL`

R4.2 extends this candidate in place with opaque credential presentation; the R4.2 report is authoritative for the updated hash and dependency.

## Implemented

- Added `eazinvoice_validate_capability(...)` as a candidate database-side registry validator. It binds capability ID, user, business, company, operation, audience, purpose, authorization version and nonce, and checks expiry and revocation. It does not trust raw GUC values and is not executable or granted to `PUBLIC`.
- Added `runTrustedAuthorizedTransaction(...)`, an isolated application contract that verifies the cryptographic proof before `BEGIN`, validates the protected registry inside the transaction, executes the operation, commits, rolls back on failure and releases/destroys unsafe clients.
- Updated the candidate hash descriptor and added focused R4.1 tests.

## Explicit limitations

This does not create a trusted issuer, protected trust anchor, broker role, role grants, RLS policies, legacy policy replacement or operational route integration. The database function validates a protected registry record but does not itself verify Ed25519; PostgreSQL-native cryptographic verification is not established in the repository. Therefore independent database authority is only partially implemented.

Financial and KYC mutator authority remains incomplete and fail-closed. Membership/entitlement authority, startup-read privilege isolation and complete table-level RLS remain candidates requiring further implementation and PostgreSQL verification.

## Test evidence

The complete prior suite plus R4.1 was run offline: 93 tests passed, 0 failed, 0 skipped, 0 TODO. Syntax checks and `git diff --check` passed. No PostgreSQL or SQL execution occurred.

R2.3 remains PARTIAL; R3 remains CORE_IMPLEMENTED_OFFLINE; R5 remains unstarted. Stage 3 remains NO-GO.
