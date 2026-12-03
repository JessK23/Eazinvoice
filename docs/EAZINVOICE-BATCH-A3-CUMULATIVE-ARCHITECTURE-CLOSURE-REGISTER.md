# EazInvoice Batch A3 Cumulative Architecture Closure Register

Status: PARTIAL; integrated acceptance and operational activation remain blocked.

This register preserves unresolved requirements across R2-C1, R2-C2, A2 dependencies and live acceptance. `complete-offline` means source evidence exists only; it is not live acceptance.

| ID | Architecture / FIN scope | Layer | Evidence | Required resolution | Status / blocker |
|---|---|---|---|---|---|
| C1-R01..C1-R10 | A3 structural ownership/catalog gates | candidate | `batch-a3-r4b-c2-closure-register.json`; Unit01/gates/tests | complete exact catalog and negative corpus | partial; live catalog absent |
| C2-01 | reciprocal financial relationships | candidate | Unit02/03 | PostgreSQL catalog and behavior acceptance | partial; live verification |
| C2-02 | posted event/journal consistency | candidate | Unit03/04; posted-event fixture | concurrency and behavioral acceptance | partial; live verification |
| C2-03 | historical source integrity | candidate | Unit04 | source existence, ownership and lineage audit | open; implementation incomplete |
| C2-04 | restrictive dependency reconciliation | candidate | Unit05 | exact normalized identity/dependency comparison | partial; candidate improved, live catalog absent |
| C2-05 | event-first financial corpus | target | A3 fixtures and R2-C1 evidence | complete bounded fixture and PostgreSQL acceptance | partial |
| C1-R2-RES-01..RES-05 | R2-C1 posting, downgrade, locks, concurrency, audits | target | R2-C1 fixtures/tests | separate-session execution and final verification | open; no live execution |
| C2-RES-01 | accounting exception authority | candidate | Unit03 source authority function | process-specific eligibility for manual/opening/closing/corrective | open; unconditional bypass removed only by future correction |
| C2-RES-02 | corrective/commercial lineage | candidate | source contract; accounting service writers | source-backed lineage checks | open; mappings incomplete |
| C2-RES-03 | source lifecycle protection | candidate | source tables and Unit03 | protect ownership, identity, deletion and lineage changes | open; no source-table triggers established |
| C2-RES-04 | preventive/historical consistency | candidate | Unit03/04 | equivalent source existence, ownership and lineage audits | open |
| C2-RES-05 | unresolved labels | application/candidate | `apps/api/src/accounting-service.js:175,530,664,706,759,807,841`; source contract | resolve or keep fail-closed | partial; seven labels unresolved |
| C2-RES-06 | source-authority fixtures | target | `tests/fixtures/option-b-a3-c2-r2a-*` | add valid, missing, cross-company, lineage and lifecycle cases | partial; SQL not executed |
| C2-RES-07 | complete FP-01..FP-20 process audit | architecture | audit/report package | individual pre/post evidence for all stages | open |
| A2-MANDATORY-* | Batch A2 structural closure | candidate/live | `batch-a2-mandatory-closure-register.json` | satisfy all blocking entries independently | partial |
| LIVE-IDENTITY | PostgreSQL target/role identity | live | none in this phase | authorized catalog inspection | blocked |
| LIVE-CATALOG | actual constraints, indexes, dependencies, validation | live | none in this phase | disposable PostgreSQL 17 verification | blocked |
| LIVE-RECOVERY | backup restoration and rollback evidence | live | prior planning only | separately authorized recovery test | blocked |
| OPERATIONAL | migration safety, roles, grants, RLS, startup | operational | migration safety remains `EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL` | separate authorization and acceptance | blocked |

## Classification policy

Allowed statuses are `open`, `partial`, `complete-offline`, `blocked-live`, and `accepted-independent`. `accepted-independent` is not assigned by this implementation phase. A requirement cannot be closed by a report-only claim or by an offline test where live evidence is required.

## Current decision

R2-C1 remains PARTIAL, R2-C2 remains PARTIAL, R2-C3 is PARTIAL. Batch A1 remains offline accepted, Batch A2 remains PARTIAL, Batch A3 and CIR Checkpoint 1 remain PARTIAL. No migration, database or operational action is authorized.
