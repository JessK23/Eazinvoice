# EazInvoice Backend Suspension Checkpoint — 2026-12-03

This document preserves the repository state at the GC-04A offline infrastructure checkpoint before UI/UX work.

## Classification

- GC-04A: PARTIAL — specific implementation and runtime prerequisites remain.
- Gate A: conditional approval retained.
- Gate B: owner accepted with explicit conditions.
- Gate C: not executed.
- GC-04B: not authorized.
- Candidate execution: locked out.
- Stage 3 and production: NO-GO.

Authoritative archive: `docs/EAZINVOICE-WP01-U05-GC-04A-INTEGRATED-INFRASTRUCTURE.zip`.
Expected archive SHA-256: `FA6FD499E3DC398152AF19973D14BD7707E5D4EBE365AB1779DA0774BC9B54C7`.

## Offline evidence baseline

GC-04A infrastructure: 19/19; GC-R2 preparation: 11/11; Unit05: 207/207; cumulative closure: 39/39; combined: 276/276; generic synthetic scenarios: 464/464. These are offline/synthetic results and do not establish PostgreSQL runtime acceptance.

## Protected decisions and sources

The business/company identity distinction, company isolation, independent ledgers, RLS, restricted roles, transaction-local authorization, FIN-01 through FIN-32, GC-R2 sources, GC-04A sources, historical migrations, regression suites and candidate execution lockouts remain protected. Historical contract SHA-256: `27EA2B64835D33123CBF158598E196EDD4A9F522110695B1FB80A22F7DEAA9B6`. Unit05 candidate SHA-256: `68A08A32E651AE6A8751386150A8B6C1C5558C290302CA369417A1AED385606F`.

## Outstanding backend obligations

GC-A-B01 through GC-A-B08 remain partial where live transport, trusted key custody, Windows ACL/reparse guarantees, postconnection identity, actual catalog collection, durable replay, runtime evidence provenance, historical ledger state, or field-specific PostgreSQL behavior is required. FIN-30, FIN-31, FIN-32 and DEF-07/R6-B06 remain open.

## Resumption point

Backend resumption point: GC-04A-FINAL. UI/UX work must remain on a separate non-deploying branch and preserve these boundaries. No deployment or production-readiness claim follows from this checkpoint.
