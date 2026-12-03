# Gate 2B-A Remediation R4 — Trusted Authorization Foundation

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R4_PARTIAL`

## Dependency verification

The reported R3 hashes were verified before implementation. R2.3 remains PARTIAL because credit adjustments, live PostgreSQL enforcement and trusted financial authority remain incomplete. Those gaps do not prevent preparing a separate capability-verification foundation, but they do prevent operational authorization.

## Implemented candidate work

- `apps/api/src/trusted-capability-verifier.mjs` provides an isolated Ed25519 verification contract requiring explicit user, business, company, operation, audience, purpose, expiry, authorization version, nonce and signature. It rejects scope mismatch, stale versions, expiry, replay and invalid proofs. It is not imported by operational startup.
- `trusted-capability-foundation-CANDIDATE-NOT-APPROVED.sql` defines candidate capability and revocation state, nonce uniqueness and non-public table access.
- The isolated dependency descriptor records the candidate hash and keeps it outside executable discovery.

## Security boundaries not claimed complete

No trusted issuer, protected trust anchor, database-independent cryptographic verification function, role provisioning, RLS activation, policy replacement, provider authenticity, financial authority wrapper or route integration was implemented. The current application contract still relies on injected verification and is not operationally wired.

Because PostgreSQL cryptographic support and approved role ownership are not verified, the candidate SQL is not executable-ready. Legacy business-only policies and migration 032/042/052 compatibility remain unresolved. No caller-controlled GUC or authority reference is accepted by the new verifier.

## R4 acceptance evidence

Focused R4 tests cover explicit cryptographic verification requirements, candidate non-public state, executable-discovery exclusion, migration lockout and policy preservation. They are offline/static tests only. PostgreSQL RLS, effective privileges, transaction-local pool behavior and concurrent revocation remain deferred to live verification.

## Status matrix

| Area | Status |
|---|---|
| Capability verification contract | Implemented offline |
| Capability issuance authority | Not implemented; R4 trust-anchor dependency |
| Company/user RLS candidates | Not complete; policy inventory/replacement required |
| Financial authority integration | Not complete; R2.3 remains partial |
| KYC specialized authority | Not complete; R3 mutators remain untrusted candidates |
| Restricted roles and grants | Not implemented |
| PostgreSQL enforcement | Deferred live verification |
| Migration packaging | Unchanged and locked out |

R5 must not begin automatically. Stage 3 remains NO-GO.
