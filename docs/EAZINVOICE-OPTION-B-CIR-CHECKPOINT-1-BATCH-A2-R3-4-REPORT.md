# EazInvoice Option B CIR Checkpoint 1 — Batch A2 R3.4

## Status

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_4_PARTIAL`

This is a repository-only candidate closure package. No PostgreSQL connection, SQL execution, migration, historical audit, role/grant change, service startup, or production operation was performed.

## Implemented corrections

| Requirement | Source | Result |
|---|---|---|
| Row-level historical ownership counts | `database/design/option-b-corrected-track/implementation/group-a2-r3-3-historical-integrity-audit-CANDIDATE-NOT-APPROVED.sql` lines 6–12 | Offline implemented; live schema/data verification required |
| Financial lineage and ownership checks | same file lines 14–28 | Offline implemented; live verification required |
| Historical payment classification and companion checks | same file lines 31–38 | Offline implemented; live verification required |
| Nine historical A2 uniqueness definitions | `.../group-a2-r3-3-pre-uniqueness-audit-CANDIDATE-NOT-APPROVED.sql` lines 6–22 | Offline implemented |
| Applicable Stage C/provider uniqueness targets | same file lines 16–22 | Offline implemented |
| Constraint/index OID separation | `.../group-a2-r3-3-restrictive-reconciliation-CANDIDATE-NOT-APPROVED.sql` lines 7–31 | Offline implemented; live catalog evidence required |
| All-index duplicate comparison | same file lines 34–42 | Offline implemented; live catalog evidence required |
| Behavioral fixture parent ownership and rejection capture | `tests/fixtures/option-b-r3-2r-deliverable-3-behavioral.sql` lines 18–56 | Offline implemented; disposable PostgreSQL execution required |
| Focused R3.4 regression coverage | `tests/option-b-gate-2b-a-batch-a2-r3-4.test.js` | Offline verified |

## Defect closure details

The historical audit no longer counts `pg_class` rows as financial violations. It counts actual rows and adds explicit identity, companion, unresolved-mapping, and normalized allocation checks. The pre-uniqueness inventory now includes the nine requested historical A2 targets and retains applicable Stage C and provider namespace targets. The reconciliation candidate distinguishes `pg_constraint.oid`, `pg_constraint.conindid`, and standalone `pg_class.oid`; `pg_get_constraintdef` is called only with a constraint OID. Index inspection is relation-wide and reports ordered attributes, predicates, NULL semantics, readiness, validity, immediacy, access method, and dependency identities.

## Important remaining limitations

1. The pre-uniqueness SQL still reports duplicate counts and does not itself raise a final exception or produce a machine-consumable fail-closed result contract. It remains a candidate audit, not an executable gate.
2. The candidate SQL has not been parsed or executed by PostgreSQL 17. Catalog semantics, column availability, deparsed expressions, and historical data results remain live-unverified.
3. Restrictive reconciliation remains evidence-only. No guarded removal operation is present and no object may be removed from this package.
4. The behavioral fixture is intentionally non-operational and requires a separately authorized disposable PostgreSQL environment.
5. The accepted frozen financial structural source remained unchanged at SHA-256 `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`.

## Offline tests

Focused command:

```text
node --test tests/option-b-gate-2b-a-batch-a2-r3-4.test.js
```

Result: 5 passed, 0 failed, 0 skipped, 0 todo.

Applicable suite command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*'} | ForEach-Object FullName
node --test $files
```

Result: 279 passed, 0 failed, 0 skipped, 0 todo. `node --check` passed for the new test. `git diff --check` produced only pre-existing LF/CRLF normalization warnings and no whitespace errors.

## Closure classification

| Classification | Scope |
|---|---|
| OFFLINE IMPLEMENTED AND VERIFIED | Source corrections above; focused and applicable offline tests |
| IMPLEMENTED — LIVE VERIFICATION REQUIRED | Historical row-level audits, catalog identity/dependency checks, behavioral SQL fixture |
| BLOCKED | Operational fail-closed pre-uniqueness gate; PostgreSQL compilation/catalog execution; historical data audit; constraint validation; writer compatibility; migration/activation approval |

## Required next gates

Independent source review must verify this package and archive. A separately authorized disposable PostgreSQL 17 run must then validate SQL compilation, catalog definitions, historical data findings, constraint behavior, and fixture outcomes. Migration safety remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL`; Stage 3 and Batch A3 remain NO-GO.

## Archive verification

Archive: `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A2-R3-4-SOURCE-REVIEW.zip`  
Entries: 60  
Size: 110,108 bytes  
SHA-256: `145B73A22A9BB1510FCB508496B5D0D039D536BD07789A9E8CBC9EE064998149`

The archive contains the implementation directory, canonical ownership source catalog/specification, behavioral fixture, R3.3/R3.4 tests, and this report. Credentials, private keys, environment files, dumps, and customer/KYC records were excluded.
