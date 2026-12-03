# EazInvoice WP01 Unit05 — Independent Historical Contract Acceptance Review

Classification: **NOT ACCEPTABLE — BLOCKED**

Scope: repository-only review. No PostgreSQL, SQL, migration or operational command was executed.

## Integrity and provenance

The recovered contract SHA-256 was independently recomputed:

`27EA2B64835D33123CBF158598E196EDD4A9F522110695B1FB80A22F7DEAA9B6`

The JSON identifies status `PARTIAL_OFFLINE_EXPANDED_NOT_APPROVED` and PostgreSQL source release `REL_17_11`, commit `083ac033419f690758508e08c1736089384bbee8`. Its source references resolve to existing repository files, including migrations 008, 009 and 013, A3 Units 01–03, and the checked-in PostgreSQL 17.11 source snapshot. No local Git commit containing this untracked contract was found; therefore provenance is repository-source-backed but not Git-history-approved.

The incomplete `docs/EAZINVOICE-WP01-U05-FK-CONTRACT-V1.0.json` reports the same expected 8/4/40/32/32 totals but contains only 6 outgoing, 4 incoming and 4 trigger objects. The historical verified contract is materially more complete and predates the current candidate source review artifacts, but remains explicitly partial and unapproved.

## Declaration validation

| Inventory | Result | Evidence |
|---|---:|---|
| Present relationships | 8/8, unique, required fields present | Historical verified JSON |
| Expected-absent relationships | 4/4 | Historical verified JSON |
| Outgoing dependencies | 40/40, no duplicate serialized declarations | Historical verified JSON |
| Incoming dependencies | 32/32, no duplicate serialized declarations | Historical verified JSON |
| Trigger roles | 32/32, no duplicate serialized declarations | Historical verified JSON |
| Source references | 9/9 resolved | Repository filesystem check |

The declarations are independently enumerated rather than generated from a live catalog. Stable symbolic identities are used for environment-specific OIDs. Nullability, supporting-index deployment state, actual OIDs and deployed catalog multiplicity remain live requirements.

Declaration classification: relationship identities and historical actions are **VERIFIED — SOURCE BACKED**; dependency and trigger shapes are **SOURCE-BACKED EXPECTATIONS — REQUIRES LIVE CATALOG VERIFICATION**; deployed presence and runtime identity are **REQUIRES LIVE CATALOG VERIFICATION**. No declaration was classified as conflicting or unsupported during this review.

## Candidate gap register

| Area | Current candidate evidence | Finding |
|---|---|---|
| Expected relationships | Candidate SQL `group-a3-05...sql:11-20` and verifier `a3-unit05-source-verifier.mjs:18-31` | Relationship rows are checked structurally, but the verifier is still source-pattern based rather than contract-object based. |
| Expected outgoing dependencies | Candidate SQL `:52-65` | Expected tuples use observed `replacement_child`, `replacement_parent` and resolved target data; complete independent 40-item contract binding is not implemented. |
| FK operator arrays | Candidate SQL `:84-90` | `conpfeqop`, `conppeqop` and `conffeqop` are not independently compared against the recovered contract. |
| Trigger roles | Candidate SQL `:68-80` | Aggregate/OR-based role selection and count checks remain; the recovered 32-role inventory is not independently consumed. |
| Incoming dependencies | Candidate SQL `:68-77` | Four-role shape and EXCEPT ALL are present, but expected identities are derived from selected actual trigger rows rather than the fixed 32-role contract. |
| Protected references | Existing FIN and architecture artifacts | Candidate Unit05 does not independently enforce the complete FIN-01–FIN-32 register; this requires a bounded reconciliation implementation. |

## Architecture reconciliation

No conflict was found with the approved distinction between `business_id` and `company_id`, company-specific ledgers, inter-company commercial workflows, journal/event lineage, immutability and reversal-based correction. The contract does not authorize policy changes or operational activation.

## Required owner decisions and live gates

1. Approve the recovered historical JSON as the source contract for implementation reconciliation.
2. Approve normalization of symbolic OID/attribute/index identities into the candidate verifier.
3. Separately authorize read-only PostgreSQL catalog verification for actual relation, index, operator, trigger and dependency state.
4. Retain candidate execution lockout until independent source acceptance and live catalog acceptance are complete.

## Recommendation

**NOT ACCEPTABLE — BLOCKED** for implementation approval. The contract is materially recoverable and complete as an offline declaration set, but the current candidate does not yet bind its enforcement to the complete fixed 40/32/32 contract. WP01 Unit05 remains `PARTIAL`; Stage 3 remains `NO-GO`.
