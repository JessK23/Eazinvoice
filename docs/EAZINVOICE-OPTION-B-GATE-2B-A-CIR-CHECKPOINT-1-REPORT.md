# Gate 2B-A-CIR Checkpoint 1 — canonical ownership and schema compatibility

## Classification

`EAZINVOICE_OPTION_B_GATE_2B_A_CIR_CHECKPOINT_1_PARTIAL`

Checkpoint 1 now has a deterministic source catalog, explicit ownership specification, generated locked candidate units, an independent completeness validator, and focused negative fixtures. It remains PARTIAL: the source does not prove compatible ownership definitions for all historical tables, so the validator records unresolved dispositions rather than authorizing guessed constraints. No historical mapping, audit, backfill, constraint validation, RLS activation, or database execution occurred.

## Measured source inventory

The generator inspected historical migrations and corrected candidate SQL and produced:

- 93 distinct table identities after excluding dynamic `public.%I` format tokens.
- 73 identities introduced by historical migration SQL.
- 28 identities referenced by corrected candidate SQL.
- 54 identities referencing `company_id` in source.
- 83 identities referencing `business_id` in source.
- 4 explicitly mapped direct company-owned entries and 83 unresolved entries in the generated specification.

The complete individual inventory is [here](EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-SCHEMA-INVENTORY.md). Mechanical source references are evidence of definitions or assumptions, not proof that a live database contains the object.

## Implemented candidate units

- `company-ownership-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql` explicitly rejects missing required objects and ownership columns.
- `company-ownership-composite-constraints-CANDIDATE-NOT-APPROVED.sql` provides explicit invoice/customer composite targets and a guarded immutable-ownership trigger candidate.
- `historical-company-ownership-audit-CANDIDATE-NOT-APPROVED.sql` remains read-only and unexecuted.
- `canonical-ownership-specification-DRAFT.json` is the generator input.
- Generated `01` through `05` units cover prerequisites, composite constraints, audit, immutability, and final enforcement.
- `scripts/option-b-validate-ownership-candidates.mjs` independently checks generated objects and negative fixtures.

The candidates do not infer historical ownership, silently skip missing tables, or equate `company_id` and `business_id`.

## Structural gaps preventing completion

1. The listed historical financial resources do not all have source-verified compatible `company_id` and `business_id` columns.
2. Composite target keys and foreign keys are not fully defined for every child relationship.
3. Ownership immutability triggers are not implemented for every applicable table.
4. Historical mapping and duplicate/orphan resolution remain undecided.
5. Existing legacy constraints/policies have not been compiled or reconciled against the candidate definitions.

These are internal structural gaps, not merely prohibited live verification. Checkpoints 2–6 were not advanced.

## Tests

The new Checkpoint 1 test file covers explicit table prerequisites, composite constraint presence, non-idempotent constraint definitions, migration lockout, and identity-alias/default-company rejection. Existing CIR regression coverage remains required.

Stage 3 remains NO-GO.
