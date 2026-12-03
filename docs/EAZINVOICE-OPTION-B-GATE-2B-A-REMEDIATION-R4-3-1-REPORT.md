# Gate 2B-A Remediation R4.3.1 — Transaction-Local Authorization Context

Classification: `EAZINVOICE_OPTION_B_GATE_2B_A_REMEDIATION_R4_3_1_CORE_IMPLEMENTED_OFFLINE`

## Missing primitive resolved

R4.3 previously lacked a database-evaluable authority context. The candidate now stores validated scope in `eazinvoice_transaction_authorization_context` and binds every row to `pg_backend_pid()` and `txid_current()`. A stale row from a prior transaction or reused pooled backend does not match the current transaction identity.

`eazinvoice_establish_transaction_context(...)` first calls the protected capability validator, rechecks the authoritative registry scope, then records the context. User, parent and company predicates require matching backend, transaction, scope and operation. Representative user/company KYC policies enable and force RLS; full coverage remains R4.3.2.

## Exact candidate functions

- `eazinvoice_establish_transaction_context(text,text,text,text,text,text,text,text,text,text,bigint,text)`
- `eazinvoice_current_user_authorized(text,text)`
- `eazinvoice_current_parent_authorized(text,text)`
- `eazinvoice_current_company_authorized(text,text,text)`

All are candidate-only, `SECURITY DEFINER` with restricted search paths and revoked public execution. Dedicated owner provisioning and narrowly scoped grants remain required; no role changes were executed.

## Limitations

`txid_current()` assigns a transaction ID and context rows persist after commit; the row is harmless without matching transaction identity but bounded cleanup and retention policy require live operational review. Savepoint, cancellation, isolation and concurrent revocation behavior remain PostgreSQL verification requirements. The representative policies are not a complete system-wide RLS replacement.

## Tests

The full prior suite plus R4.3.1 focused tests passed offline. No PostgreSQL or SQL execution occurred. R4.3.2 remains required for complete policy coverage, legacy replacement and system-wide roles.
