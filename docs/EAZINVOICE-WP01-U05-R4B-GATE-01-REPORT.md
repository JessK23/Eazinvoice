# WP01-U05 R4B Gate 01 report

Classification: `EAZINVOICE_BATCH_A3_WP01_U05_R4B_GATE_01_PARTIAL`

## Gate result

The relationship-specific contract is implementation-ready in structure, and the PostgreSQL source findings are now consolidated. The persisted dependency contract is clarified: operator dependency addresses are constructed by `CreateConstraintEntry`, deduplicated by `record_object_address_dependencies`, then omitted by `recordMultipleDependencies` because text equality OID 98 is pinned. The resulting persisted ordinary text-FK inventory remains `2k+1`.

The eight relationship definitions, including historical single-column FKs and deferred reciprocal candidate FKs, are preserved in `EAZINVOICE-WP01-U05-DEFINITIVE-FK-TECHNICAL-CONTRACT-V1.0.md`.

## Confirmed source controls

- `FirstUnpinnedObjectId = 12000` (`transam.h:196`).
- `IsPinnedObject` boundary and exceptions (`catalog.c:343–389`).
- Operator-address construction and deduplication (`pg_constraint.c:320–365`, `dependency.c:2826–2835`).
- Pinned-row omission and no storage-level duplicate suppression (`pg_depend.c:63–132`).
- FK check triggers (`tablecmds.c:12353–12400`).
- FK action triggers and CASCADE/nondeferrable behavior (`tablecmds.c:12416–12540`).
- Internal trigger-to-constraint dependency (`trigger.c:1051–1062`).

## Architecture assessment

The mandatory pre-assessment remains source evidence from the approved FP01–FP20 audit. The implementation remains unchanged. No implementation gap is marked corrected merely because this contract is documented. Live catalog state, historical data, runtime behavior, restore, concurrency, RLS and role verification remain deferred.

## Remaining blocker

The current checkout does not contain the recovered Unit06 test source required to reproduce the 39-test and combined 65-test suites locally. Those results remain independently reported evidence from the consolidated archive. Accordingly this gate is PARTIAL and R4B is not authorized to begin automatically.
