# Batch A2 Offline Structural Implementation

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_OFFLINE_PARTIAL`

Batch A1 is recorded as `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A1_OFFLINE_STRUCTURAL_ACCEPTED` and its eight units were not modified.

Implemented as candidate-only source artifacts:

- Historical resource preparation and type checks for seven migration-defined tables.
- Seven company-scoped unique-target candidates matching historical uniqueness predicates.
- Sixteen source-backed historical financial relationship constraints plus seven canonical ownership FK candidates; candidate-only resources remain deferred to their existing candidate SQL.
- Seven non-partial composite identity targets and seven ownership immutability trigger candidates.
- Actual-table historical orphan/ownership audits for the implemented relationships.
- Validation and mandatory ownership candidates.
- Explicit blockers for uniqueness activation and immutability until catalog/data prerequisites are met.
- Cross-batch dependency register and non-executable acceptance scenario source.

The repository has no separate vendor-payment table in the inspected historical migrations; no such table or relationship was invented. Financial-event and journal links are deferred to Batch A3. Candidate reservation/reversal/refund resources remain candidate-only and are not treated as historical tables.

The earlier “fifteen” relationship count was incorrect and is corrected here. Offline validation is limited to source/hash/syntax/regression checks. PostgreSQL compilation, catalog verification, historical audit execution and constraint enforcement remain unverified and unauthorized.
