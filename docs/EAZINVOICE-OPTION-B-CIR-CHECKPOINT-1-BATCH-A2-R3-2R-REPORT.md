# EazInvoice Batch A2-R3.2R — Financial Structural Reconciliation

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_2R_PARTIAL`

Repository-only candidate implementation. No PostgreSQL connection, SQL execution,
migration, role, grant, RLS, application, service or provider operation occurred.

## Implemented bounded correction

The original Unit09 remains unchanged as evidence:

`database/design/option-b-corrected-track/implementation/group-a2-09-candidate-only-preparation-CANDIDATE-NOT-APPROVED.sql`

Its previous SHA-256 was `F301F78FC253B662CF5E0F0A84F58D9AE46D1BA760D811259FB05BF26AE8BD6`.
It checked only a primary-key name, required `business_id` before preparation,
and created a duplicate reservation target.

The amended candidate is:

`database/design/option-b-corrected-track/implementation/group-a2-09r2-financial-candidate-preparation-CANDIDATE-NOT-APPROVED.sql`

SHA-256: `81697E652671DBB49224D186005C6428931CCBB603BA99C71E0ACD2C5D8910F1`.
It performs ordered `pg_constraint.conkey`/`pg_attribute.attnum` primary-key
validation, requires all four candidate resources and ownership columns, verifies
the single authoritative reservation target, and adds candidate-only ownership FKs.
It does not create candidate resources, resolve provider identity, or claim
operational readiness.

## Architectural decisions retained

- `eazinvoice_payments` remains the shared customer/vendor payment resource.
- No separate vendor-payment table was introduced.
- Candidate resources remain supplemental and non-authoritative.
- Nullable allocation lineage remains a separate fail-closed design requirement;
  a nullable `MATCH SIMPLE` FK alone is not treated as sufficient.
- Mutator defects remain Checkpoint 2 blockers: reversible-amount arithmetic,
  exact allocation identity, refund binding, partial-refund state, idempotent
  parameter comparison, provider verification, writer compatibility, balances,
  trusted caller authorization, atomicity and concurrency.

## Explicitly unresolved

Provider-wide event identity, vendor-payment source identity, customer/vendor
direction enforcement, historical mapping, duplicate audits, constraint
validation and application-writer compatibility require later review. No
numbered migration or operational manifest was changed. Units 04–08 and Batch A1
were not modified.

## Offline evidence

New focused test:

`tests/option-b-gate-2b-a-batch-a2-r3-2r.test.js`

SHA-256: `6D88B9CBFFB4DEFFFB9B7AD078C35F733C4A413FA5BA114EB8D59315DFACAFD8`.
The test asserts amended Unit09 use, ordered primary-key inspection, ownership
coverage, nullable-lineage deferral, provider-identity deferral and candidate-only
status. The applicable offline suite must still be run; no PostgreSQL behavioral
tests are claimed.

## Acceptance matrix

| Requirement | Status | Evidence |
|---|---|---|
| Four candidate definitions recovered | Completed | Prior reconciliation and archive |
| Unit09 ordered PK validation | Completed | Amended Unit09 |
| Unit09 ownership preparation | Partial | Candidate FKs prepared; source definitions must expose business_id |
| Duplicate reservation target removal | Partial | Amended unit requires one target; old Unit02/Unit09 files remain historical evidence |
| Exact allocation/payment/invoice lineage | Partial | Requires additional candidate targets and nullable consistency checks |
| Vendor-payment source identity | Blocked | Historical/source mapping unresolved |
| Provider-wide event uniqueness | Blocked | Provider namespace contract unresolved |
| Mutator behavior | Blocked | Deferred to Checkpoint 2 |
| PostgreSQL catalog compilation | Deferred | Live/disposable PostgreSQL authorization required |
| Historical audits and mapping | Deferred | R3.3 authorization required |

## Next gate

Do not proceed to R3.3, R3.4, Batch A3 or Stage 3. The next required review is
independent source review of this amended candidate, followed by separately
authorized historical and PostgreSQL validation. The migration safety state
remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`.
