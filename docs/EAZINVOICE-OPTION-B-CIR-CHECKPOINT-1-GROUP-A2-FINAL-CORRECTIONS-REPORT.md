# EazInvoice Option B CIR Checkpoint 1 — Batch A2 Final Corrections

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_OFFLINE_PARTIAL`

This report records the latest repository-only Batch A2 corrections. The candidate SQL remains non-operational and `Stage 3` remains NO-GO.

## Implemented structural corrections

- Unit 01 now validates canonical text identifier types and conditionally checks candidate-only resource identifiers without creating candidate tables.
- Unit 02 now includes historical credit/vendor-credit idempotency targets, unconditional credit/vendor-credit number targets, and transaction relationship targets.
- Unit 03 now includes canonical ownership FKs and underlying invoice/customer, bill/vendor, payment/invoice, credit/invoice and refund/invoice consistency FKs, with candidate-only amendments conditional on table existence.
- Unit 04 now audits ownership, underlying transaction mismatches, idempotency duplicates, candidate-only mismatches, and nullable-reference-safe orphan conditions.
- Unit 05 now performs guarded nine-object historical uniqueness reconciliation, checks exact historical constraint/index definitions and `pg_depend`, validates replacement index properties, and performs no removal.
- Units 06–08 now validate the added consistency objects, enforce ownership nullability, and attach ownership-immutability triggers for historical and candidate-only resources.
- No vendor-payment persistence table was invented; the repository remains unresolved on that architectural target and defers it to Batch A3.

## Current candidate hashes

| Unit | SHA-256 |
|---|---|
| 01 | `F550BF412C2779BBC0996A0E47B11B71FEE15DF8D843C988A310E6BBFCA46FA9` |
| 02 | `0D79885897051E6CA6FA2D58623A8E42265FED2BA2ED6F5E6115C1FF197F986C` |
| 03 | `8DC3C6A541D12FE777C0EC8AC9D9CC5F072FA43147572AC19069FD32266C935A` |
| 04 | `6AB0883ED156BD204462DD0EE853DB366F78AD585F59DD2A761AE2619D1E997A` |
| 05 | `644EAE27742E94B62179581FDA94A607AD5C6214D0F535AEB8D0DC1F78A49B6C` |
| 06 | `AE1DFDC152EF9C5FB853542544472B2B2365CF63EF342255D469A0025E972E17` |
| 07 | `3C637609235022D4C4C8CE38F9AF4D95000471E063D2133234DC8C30C431D3E7` |
| 08 | `BD64EE26F75FFDA76C66097CB257921D944526AA834A88179F5B6F350222C571` |

Both A2 dependency descriptors were updated to these hashes. Existing numbered migrations, operational manifests and Batch A1 artifacts were not changed.

## Offline evidence

Focused command:

```text
node --test tests/option-b-gate-2b-a-batch-a2.test.js
```

Result: 5 passed, 0 failed.

Applicable regression command:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -match '^(option-b-phase-2b[1-7]|option-b-gate-2b-a.*|option-b-gate-2b-a-remediation-r[1-4].*)\.test\.js$'} | ForEach-Object FullName; node --test $files
```

Result: 217 passed, 0 failed. `node --check tests/option-b-gate-2b-a-batch-a2.test.js` passed. `git diff --check` reported only pre-existing LF/CRLF normalization warnings and no whitespace errors.

## Remaining status

| Requirement | Status | Evidence / blocker |
|---|---|---|
| Offline A2 structural SQL corrections | Completed | Eight candidate unit files and focused assertions |
| Descriptor hash reconciliation | Completed | Both draft dependency descriptors |
| Candidate-only resource separation | Completed | Unit 01/03/04 conditional logic and tests |
| Historical uniqueness/dependency guards | Completed offline | Unit 05; actual catalog state remains unverified |
| Vendor-payment persistence model | Partial | No authoritative table found; no table invented |
| Historical duplicate/ownership preflight | Blocked pending live evidence | Candidate SQL only; not executed |
| PostgreSQL catalog compilation and constraint compatibility | Deferred to live verification | No connection authorized |
| Batch A3 financial-event/journal relationships | Deferred | Explicit dependency in A2 descriptor |
| Operational approval | Blocked | All A2 SQL remains `CANDIDATE-NOT-APPROVED` |

The archive generated with this report is source-review evidence only. It does not authorize execution, migration application, role/grant changes, or progression to Batch A3.
