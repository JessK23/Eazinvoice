# Group A1 Core Accounting Structural Candidate

Status: `EAZINVOICE_OPTION_B_GATE_2B_A_CIR_CHECKPOINT_1_PARTIAL`

Added the authoritative non-approved candidate:

`database/design/option-b-corrected-track/implementation/group-a1-core-accounting-structural-CANDIDATE-NOT-APPROVED.sql`

The candidate covers the eight authorized resources, uses `line_id` for invoice and purchase-order item identity, preserves nullable invoice/payment relationships, uses canonical company identity `eazinvoice_companies.id`, and defines composite company-parent relationships rather than single-column financial `company_id` foreign keys.

Structural candidate counts:

| Category | Required | Candidate statements |
|---|---:|---:|
| Ownership column preparations | 16 | 16 |
| Canonical company FK targets | 6 | 6 |
| Composite unique target keys | 6 | 6 |
| Composite financial FKs | 7 | 7 |
| Historical audit queries | 8 | 8 |
| Historical validation/activation | deferred | 0 executed |

The candidate remains non-approved and unexecuted. Duplicate or pre-existing constraints must be reconciled against live catalogs before any activation authorization. Historical mapping, population, validation, immutability-trigger activation and `NOT NULL` enforcement remain separate gates.

Offline-only verification is required before considering this candidate complete. No PostgreSQL or SQL execution occurred.
