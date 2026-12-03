# Gate 2B-A Remediation R4.2.1 — Atomic Capability Consumption

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R4_2_1_CORE_IMPLEMENTED_OFFLINE`

## Implementation

- Issuance now derives replay policy from the authoritative operation, not the caller. Read operations receive `reusable_read`; mutation/specialized operations receive single-use policy.
- Mutation capabilities bind a SHA-256 request digest over operation, resource identity and material parameters.
- `eazinvoice_consume_mutation_capability(...)` performs a conditional state transition requiring credential possession, exact scope, request digest, current version, expiry, non-revocation and `consumed_at IS NULL`. PostgreSQL's row update/locking semantics provide the candidate atomic-consumption boundary.
- The transaction wrapper selects consumption for single-use capabilities and validation for reusable reads, within the same transaction as the protected operation.

## Exact functions

- `eazinvoice_issue_capability(text,text,text,text,text,text,text,text,bigint,timestamptz,timestamptz,text,bytea,text,text,bytea)`
- `eazinvoice_validate_capability(text,text,text,text,text,text,text,text,text,bigint,text)`
- `eazinvoice_consume_mutation_capability(text,text,text,text,text,text,text,text,text,bigint,text,bytea)`

All remain candidate-only, `SECURITY INVOKER`, restricted `search_path`, and non-public. Role ownership/grant execution and live PostgreSQL compilation remain deferred.

## Limitations

The authoritative resolver is still an injected broker boundary and is not operationally provisioned. Database-side current membership/entitlement validation, full specialized operation integration and live concurrent PostgreSQL proof remain deferred. These are external to the bounded consumption implementation; any operation lacking a trusted resolver remains fail-closed.

## Verification

The complete prior suite plus R4.2.1 focused tests passed offline. No PostgreSQL or SQL execution occurred. Stage 3 remains NO-GO.
