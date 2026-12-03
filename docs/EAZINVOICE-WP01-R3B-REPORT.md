# EazInvoice WP01-R3B — Exact Catalog Enforcement

Status: `EAZINVOICE_BATCH_A3_CONTROLLED_CLOSURE_WP01_R3B_OFFLINE_READY`

## Scope

This bounded phase corrected Unit 05 only, added a source-level validator and expanded the existing offline mutation tests. No PostgreSQL connection, SQL execution, migration, role, grant, RLS, service or application operation was performed.

## Implemented corrections

| Area | Source evidence | Result |
|---|---|---|
| Exact replacement identity | `database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql:8-25` | Each relationship now binds child, parent, ordered child/parent keys, FK actions, match type and deferrability. |
| Exact referenced target | Unit 05:15,36-44 | Each relationship names the expected supporting index, owning relation, ordered key, uniqueness, validity, readiness, immediacy, btree method, predicate/expression nullness, opclass/collation cardinality, direction options and null semantics. |
| Dependency identity | Unit 05:28-34,47-49 | Dependency evidence includes class/object/subobject and referenced class/object/subobject/type; broad `deptype IN (...)` exemptions were removed. |
| Offline mutation enforcement | `scripts/a3-unit05-source-validator.mjs:1-22`; `tests/a3-r2c3-catalog-closure.test.js:17-25` | Mutated read-only boundary, target binding, index semantics and dependency allowance are rejected. |
| Descriptor integrity | `database/design/option-b-corrected-track/batch-a3-dependencies-DRAFT.json:19-20` | Unit 05 SHA-256 was updated; Unit 06 was not changed. |

## Hashes

- Unit 05 new SHA-256: `EE0B443974ADBC93CA4286EC278C6E4EF088CDA0D02B963901EBD7C5A070A81E`
- Unit 05 prior descriptor SHA-256: `9615C2F6F0E53782E3464FDF2CB0B96C36A47FAE46D5F85E748477268BDB102B`
- Source validator: `A22E0FA4585E5926BA82DD0BA4B7B152A903814558CE42F8FDE7CE9689DAC36E`
- Updated focused test: `F7A69F1253A0B3B16CD798AD861E2FDE0171ED9CEEC902678D4CFC4AD8DF63B7`
- Updated dependency descriptor: `6B8953560FAA65ADC6DF1BA7F4ACBABC536B0B1D67688835632C3AF500A80138`

## Tests

Focused command:

```powershell
node --test tests/a3-r2c3-catalog-closure.test.js
```

Result: 5 tests passed, 0 failed.

Applicable regression command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*' -or $_.Name -like 'a2-*' -or $_.Name -like 'a3-*'} | ForEach-Object FullName
node --test $files
```

Result: 322 tests passed, 0 failed. `git diff --check` completed without errors; only existing line-ending warnings were reported.

## Boundaries and remaining status

The SQL remains candidate-only and the migration lockout remains in force. The implementation is offline-source ready, not live catalog accepted. Actual PostgreSQL catalog contents, dependency tuples, historical data, constraint validity and deployment safety still require separately authorized live verification. Unit 06, WP01-R3C and WP02 were not started.

The complete source-review archive and verification receipt are separate deliverables. No credentials, private keys, environment secrets, database dumps or personal records are included.
