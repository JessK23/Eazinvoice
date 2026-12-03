# Gate 2B-A Remediation R4.3 — RLS and Restricted Privilege Candidates

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R4_3_PARTIAL`

## Implemented

- `restricted-runtime-privileges-CANDIDATE-NOT-APPROVED.sql` provides concrete deny-by-default revocations for capability, KYC and candidate financial state, plus startup-read isolation prerequisites.
- `company-rls-enforcement-CANDIDATE-NOT-APPROVED.sql` fails closed unless a trusted company-context validator exists. It deliberately does not add unsafe policies based on raw GUCs or caller-supplied IDs.
- Added focused R4.3 tests and candidate dependency/hash updates.

## Foundational blocker

The repository does not yet contain a trusted transaction-local company-context function that RLS can evaluate without caller-controlled session state. Adding permissive policies now would create an authorization bypass or ambiguous policy combination. Therefore complete company/user/parent RLS, legacy policy replacement and role architecture remain unimplemented and must be completed in the next bounded security phase.

## Scope matrix

| Area | Status |
|---|---|
| Capability/KYC/financial deny-by-default candidate privileges | Implemented offline |
| Startup-read restriction prerequisites | Implemented as candidate prerequisites |
| Company CRUD RLS policies | Blocked pending trusted context primitive |
| User/parent RLS | Not implemented |
| Legacy policy replacement | Not implemented |
| Full role/membership/effective privilege matrix | Deferred to completion phase |
| PostgreSQL compilation/enforcement | Deferred live verification |

No roles, grants, policies, databases or services were changed. R4.4 must not be treated as operationally ready until the RLS/context blocker is resolved. Stage 3 remains NO-GO.
