# Batch A3 R4-B C2 R2-C2 — End-to-End Financial Source Authority

## Decision

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_R2_C2_PARTIAL`

This is repository-only candidate work. No PostgreSQL connection, SQL execution, migration, role/grant change, service startup or application write was performed.

## Implemented scope

- Added `batch-a3-r2c2-source-authority.json` with 19 source labels, explicit paths, blocked unresolved labels and a reject-by-default policy.
- Added candidate-only deferred source-authority enforcement to Unit03. It resolves only fixed source relations and requires both parent-business and company identity equality.
- Added a posted-event downgrade guard to Unit03.
- Aligned Unit04 historical source auditing with the closed allowlist.
- Updated the dependency descriptor hashes for Unit03 and Unit04.
- Added four focused offline tests in `tests/a3-r2c2-source-authority.test.js`.
- Added the source-authority audit and this report.

## Source corrections

| Item | File | Source location | Result |
|---|---|---:|---|
| Posted automatic event downgrade | `database/design/option-b-corrected-track/implementation/group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql` | 31-35 | rejects downgrade while linked automatic journal is posted |
| Fixed source resolution | same Unit03 file | 71-94 | rejects unknown, missing, unowned, cross-company and cross-business sources |
| Historical source allowlist | `database/design/option-b-corrected-track/implementation/group-a3-04-historical-financial-integrity-audit-CANDIDATE-NOT-APPROVED.sql` | 22-28 | rejects unsupported or unresolved source labels |

Current Unit03 SHA-256: `6CDFAE0DCCBA94AAB134E2C0B5D5D29D0F0CFFAB8FB412BCEFC8B3B1AF4B7711`.
Current Unit04 SHA-256: `CC5E0EE5F6BEDD87E925790AC227B603FD0CCD4507D60B25F497CC5C18ABAAA3`.

## Testing

Focused command:

```text
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js tests/a3-r2c1-r2-architecture.test.js tests/a3-r2c2-source-authority.test.js
```

Result: 28 passed, 0 failed, 0 skipped, 0 todo.

Applicable offline command:

```text
node --test <tests matching option-b-phase-2b*, option-b-gate-2b-a*, a2-*, a3-*>
```

Result before the new four-test file was included: 313 passed, 0 failed, 0 skipped, 0 todo. The final combined count is pending the post-package run and is recorded in the archive verification receipt.

## Outstanding requirements

| Requirement | Status | Reason |
|---|---|---|
| Eight fixed source mappings | Completed offline | static candidate branches and tests |
| Unknown-source rejection | Completed offline | reject policy and trigger |
| Seven unresolved writer mappings | Partial | provider/expense labels blocked; four reversal/payment labels need lineage evidence |
| Historical audit alignment | Completed offline | Unit04 allowlist aligned |
| Posted-event downgrade bypass | Completed offline | Unit03 guard and mutation-sensitive test |
| Full application compatibility | Partial | current writers still emit blocked labels |
| PostgreSQL catalog behavior | Deferred to live verification | candidate SQL not executed |
| Concurrency and pool behavior | Deferred to live verification | fixtures only |
| Migration safety / operational approval | Blocked | migration lockout remains active |

## Stop conditions

Do not approve or execute the candidate SQL until blocked labels have an approved lineage mapping, historical data has been audited, and disposable PostgreSQL 17 tests confirm deferred constraints, role behavior, concurrency and pool cleanup. Batch A2, Batch A4 and Stage 3 remain blocked.
