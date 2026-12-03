# Gate 2B-A Remediation R4.2 — Trusted Capability Issuer

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R4_2_PARTIAL`

## Selected trust mechanism

The isolated broker generates a 256-bit random opaque credential, returns it only to the trusted broker boundary, and stores only its SHA-256 verification bytes in the candidate registry. PostgreSQL validates the presented credential with `pgcrypto.digest`, then independently checks the authoritative capability scope, expiry, authorization version, nonce and revocation state. Migration 032 already establishes the repository's `pgcrypto` dependency; no new extension is introduced here.

The issuer receives authority only from an injected authoritative resolver. It rejects caller-selected permissions, mismatched identity/company scope, incomplete authority and excessive lifetimes. It is not imported by operational routes and no real credential is generated during this task.

## Implemented artifacts

- `apps/api/src/trusted-capability-issuer.mjs`: broker-side issuance contract.
- `apps/api/src/trusted-authorized-transaction.mjs`: proof plus database registry validation in one transaction.
- `trusted-capability-foundation-CANDIDATE-NOT-APPROVED.sql`: credential hash, issuer provenance, issuance function and credential-presenting validator; all relevant public execution revoked.
- R4.2 tests and dependency/hash descriptor updates.

## Replay and revocation

Nonce uniqueness prevents duplicate issuance. Revocation and authorization-version checks are performed during validation. Atomic mutation-capability consumption is not yet implemented; therefore R4.2 is partial and mutation authority remains fail-closed.

## External requirements

The broker resolver, protected issuer role, registry ownership, pgcrypto availability, role grants, RLS, revocation serialization and PostgreSQL compilation remain live verification requirements. R4.3/R4.4 remain separate packages. No operational trust anchor or credential was provisioned.

## Tests

The complete prior suite plus R4.2 was run offline: 97 tests expected after inclusion, with final results recorded in the completion response. Syntax checks and `git diff --check` are required; no PostgreSQL or SQL execution is permitted.
