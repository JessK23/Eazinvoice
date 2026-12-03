# Gate 2B-A-CIR — consolidated implementation and independent acceptance

## Classification

`EAZINVOICE_OPTION_B_GATE_2B_A_CIR_PARTIAL`

The consolidated package closes two source-level defects: operation replay policy is selected from an explicit candidate registry, and request digests use deterministic canonical encoding. The transaction-context candidate now declares one effective scope per backend/transaction. Full consolidated implementation is not complete: historical table ownership and composite constraints, financial mutator correctness, trusted signing integration, specialized role/function ownership, and complete RLS/policy replacement remain unresolved candidate work.

| Checkpoint | Result | Evidence |
|---|---|---|
| Ownership/schema compatibility | PARTIAL | Deterministic catalog/specification/generator/validator added; 83 source-derived entries remain unresolved |
| Financial/KYC integrity | PARTIAL | R2/R3 candidates exist; schema-compatible authority remains unresolved |
| Trusted authorization | PARTIAL | `trusted-capability-contract.mjs` and issuer correction; verifier-compatible signing producer remains unresolved |
| Restricted roles/specialized authority | PARTIAL | Candidate privilege SQL is non-operational; effective privileges unverified |
| System-wide RLS | PARTIAL | Representative policies only; complete policy replacement remains incomplete |
| Dependency/acceptance closure | PARTIAL | Design-only descriptor and offline tests; no executable track or live compilation |

## Consolidated defect register

| ID | Source | Root cause | Impact | Required correction |
|---|---|---|---|---|
| CIR-OWN-01 | `canonical-ownership-compatibility-CANDIDATE-NOT-APPROVED.sql` | Historical tables have uneven or absent company ownership columns | Company RLS/composite references cannot yet be enforced safely | Explicit mapping and constraint validation |
| CIR-FIN-01 | `company-financial-mutators-CANDIDATE-NOT-APPROVED.sql` | Reversal/refund semantics remain candidate-only | Potential financial integrity risk | Review against authoritative balances and concurrency |
| CIR-AUTH-01 | `trusted-capability-issuer.mjs`, `trusted-capability-verifier.mjs` | Issuer did not produce verifier-compatible signatures | Capability authenticity contract incomplete | Trusted signing authority and end-to-end verification |
| CIR-RLS-01 | `complete-rls-policy-candidates-CANDIDATE-NOT-APPROVED.sql` | Coverage is representative, not system-wide | Uncovered tables may retain legacy exposure | Complete policy inventory and replacement candidates |
| CIR-ROLE-01 | `restricted-runtime-privileges-CANDIDATE-NOT-APPROVED.sql` | Role ownership/grants are only proposed | Effective privilege boundary unknown | Separately authorized catalog verification |

## Offline evidence

New CIR tests cover unknown-operation rejection, explicit replay policy, deterministic digest stability, issuer registry use, and single-scope context declaration. Existing R1–R4.3.2-D tests remain required. These tests do not prove PostgreSQL compilation, RLS behavior, role privileges, historical data integrity, or production authorization.

No numbered migration, operational manifest, database, role, grant, service, or application route was modified. Stage 3 remains NO-GO.
