# Batch A2 Consolidated Structural Corrections

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_OFFLINE_PARTIAL`

Implemented offline:

- Seven canonical `(company_id,business_id)` ownership FK candidates.
- Seven non-partial `(company_id,id)` target indexes.
- Historical ownership, invalid-company and relationship audit additions.
- Candidate validation, business/company non-null enforcement and seven immutability triggers.
- Guarded uniqueness preflight replacing the unconditional Unit 05 exception; it verifies replacement targets and historical constraint inventory without removing anything.
- Dedicated A2 application compatibility register and expanded targeted structural test.
- Dependency descriptor hashes for all eight A2 units.

The four candidate-only resource definitions remain separate from the seven historical resources. The vendor-payment persistence target is unresolved because no authoritative vendor-payment table was found in migrations or inspected repository sources. Financial-event and journal references remain explicitly deferred to Batch A3. Candidate mutator behavior remains Checkpoint 2.

Targeted A2 tests: 4 passed. Full applicable offline suite: 216 passed, 0 failed. No PostgreSQL connection or SQL execution occurred.
