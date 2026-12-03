# EazInvoice Batch A3 R4-B C2 — Offline Structural Report

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A3_R4_B_C2_PARTIAL`

## Implemented in this bounded pass

- Unit 04 now checks missing ownership independently for all six company-owned financial resources: ledger accounts, ledger transactions, ledger entries, journal entries, journal lines and financial events.
- Unit 04 now checks canonical company existence and company/business parent consistency for each of those resources using left joins, so missing parents are not hidden.
- Unit 04 adds reciprocal event/journal identity audits.
- Unit 02 adds the candidate unique target `a3_financial_events_company_journal_uq` to support exact one-to-one reciprocal enforcement without requiring pending events to have a journal.
- The descriptor hashes for Unit 02 and Unit 04 were recalculated and updated.
- A machine-readable C1/C2 closure register records completed, partial and open requirements.

## Source evidence

| Requirement | Source | Evidence | Status |
|---|---|---|---|
| Six-resource ownership audit | `database/design/option-b-corrected-track/implementation/group-a3-04-historical-financial-integrity-audit-CANDIDATE-NOT-APPROVED.sql` | Independent `company_id IS NULL` checks for all six tables | Offline implemented |
| Parent consistency | same Unit04 file | Six `LEFT JOIN eazinvoice_companies ... id/company_id and business_id` checks | Offline implemented |
| Reciprocal identity | same Unit04 file | Bidirectional event/journal mismatch checks | Offline implemented |
| Reciprocal target support | `.../group-a3-02-composite-unique-targets-CANDIDATE-NOT-APPROVED.sql` | Partial unique target on `(company_id,journal_id)` | Offline implemented |
| Structural relationship | `.../group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql` | Company-scoped FKs remain candidate-only | Existing, not live-verified |

## Deliberately unresolved blockers

The following are actual offline implementation gaps, not merely deferred database checks:

1. Canonical-company gate does not yet prove the exact ordered primary-key type and backing unique target required by C1-R01.
2. Unit 05 does not yet provide the complete independent legacy/replacement OID, action, validation and `pg_depend` allowlist contract required by C2-04.
3. Polymorphic financial-source enforcement is limited to paired `source_type`/`source_id` presence; supported source types, ownership and corrective lineage are not established by source evidence.
4. Posted automatic-event completeness is not implemented because the authoritative status and writer contract were not established.
5. The complete C2 event-first fixture and the full isolated negative corpus are not present.
6. Reusable validator mutation tests for every mandatory C1/C2 graph and artifact requirement are incomplete.

These blockers prevent an OFFLINE_READY classification.

## Tests

Command:

```powershell
node --test tests/a3-structural.test.js tests/a3-r4b-contract.test.js tests/a2-closure-register.test.js
git diff --check
```

Result: 18 passed, 0 failed, 0 skipped, 0 todo. `git diff --check` reported only existing line-ending warnings and no diff errors. No PostgreSQL connection, SQL execution, migration, role, grant, service or production operation occurred.

## Acceptance boundary

The candidate SQL remains non-approved and execution-disabled. PostgreSQL compilation, catalog compatibility, historical-data verification and behavioral acceptance remain separately deferred, but the offline gaps listed above must be implemented before those live gates can be considered. Batch A1 remains retained; Batch A2 remains PARTIAL; Stage 3 remains NO-GO.
