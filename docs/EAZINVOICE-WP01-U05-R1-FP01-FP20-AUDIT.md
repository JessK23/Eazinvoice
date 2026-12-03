# Unit05 R1 FP01–FP20 Audit

This Unit05 audit preserves the R3T/R3U evidence and records the Unit05 delta. Each heading is an individual pre or post assessment; exact source mappings unavailable for a stage remain explicitly unresolved rather than invented. Unit05 affects catalog reconciliation only. Unit06 SQL and broader FP implementation remain unchanged.

## Pre-implementation assessments

### FP-01 — Commercial initiation (pre)
FIN: FIN-01/04. Source: `apps/api/src/store.js` (exact lines require reconciliation). Inputs/outputs: commercial request to source event. Authority/ownership: application/company. Dependencies: authentication and company context → financial source. Historical/candidate/target: outside Unit05; unchanged. Verification: partial. Gap/checkpoint/blocker: no Unit05 effect; WP01 evidence remains partial; no live operation.
### FP-02 — Trusted context (pre)
FIN: FIN-02/03. Source: `apps/api/src/server.js`, authorization candidates. Inputs/outputs: user/business/company context. Authority/ownership: capability/company. Dependencies: identity → RLS. Historical/candidate/target: unchanged by Unit05. Verification: partial. Gap/checkpoint/blocker: WP02; no database.
### FP-03 — Authorization (pre)
FIN: FIN-02/03/06. Source: `apps/api/src/plans.js`, `apps/api/src/profile-requirements.js`. Inputs/outputs: entitlement decision. Authority/ownership: capability/company. Dependencies: membership → write. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP02; no live.
### FP-04 — Financial source (pre)
FIN: FIN-04/05/28. Source: Unit03 candidate, lines 64–95. Inputs/outputs: source identity → event. Authority/ownership: source trigger/company. Dependencies: source → event. Historical/candidate/target: Unit05 does not alter. Verification: partial. Gap/checkpoint/blocker: catalog trigger evidence.
### FP-05 — Lineage (pre)
FIN: FIN-05/19/31. Source: migrations 023/044. Inputs/outputs: original/correction → lineage. Authority/ownership: policy/company. Dependencies: event → reversal. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP05 evidence.
### FP-06 — Eligibility (pre)
FIN: FIN-06/07/15. Source: accounting migrations/services. Inputs/outputs: amount/currency/period → eligibility. Authority/ownership: policy/company. Dependencies: authority → journal. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP04.
### FP-07 — Idempotency (pre)
FIN: FIN-07/20/29. Source: `apps/api/src/postgres.js`, financial candidates. Inputs/outputs: request key → one result. Authority/ownership: transaction/company. Dependencies: authorization → event. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: behavioral test.
### FP-08 — Pending event (pre)
FIN: FIN-08/10. Source: migration 013. Inputs/outputs: source → pending event. Authority/ownership: event/company. Dependencies: FP01–07 → posting. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: live catalog.
### FP-09 — Company journal (pre)
FIN: FIN-09/10. Source: migration 009. Inputs/outputs: event → journal. Authority/ownership: posting/company. Dependencies: event → lines. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: live catalog.
### FP-10 — Balanced lines (pre)
FIN: FIN-10/11. Source: migration 009. Inputs/outputs: journal → balanced lines. Authority/ownership: accounting/company. Dependencies: journal → ledger. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP04.
### FP-11 — Reciprocal linkage (pre)
FIN: FIN-11/12. Source: Unit03/Unit06 candidates. Inputs/outputs: event/journal → reciprocal links. Authority/ownership: FK/company. Dependencies: event ↔ journal. Historical/candidate/target: Unit05 reconciles targets only. Verification: partial. Gap/checkpoint/blocker: Unit06/live evidence.
### FP-12 — Derived ledger (pre)
FIN: FIN-12/16. Source: migrations 008/009. Inputs/outputs: posted lines → projection. Authority/ownership: derived/company. Dependencies: journal → report. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP04/WP05.
### FP-13 — Final integrity (pre)
FIN: FIN-13/14. Source: Unit03, migration 044. Inputs/outputs: status → final/reject. Authority/ownership: trigger/company. Dependencies: posting → audit. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: live catalog.
### FP-14 — Atomicity (pre)
FIN: FIN-14/29. Source: Unit06. Inputs/outputs: bounded work → commit/rollback. Authority/ownership: transaction/company. Dependencies: all stages. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: live behavior.
### FP-15 — Recognition (pre)
FIN: FIN-15/28. Source: `apps/api/src/postgres-accounting.js`. Inputs/outputs: event → recognition. Authority/ownership: posting/company. Dependencies: eligibility → balance. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP04.
### FP-16 — Projections (pre)
FIN: FIN-16/17. Source: `apps/api/src/financial-reporting-service.js`. Inputs/outputs: ledger → balances. Authority/ownership: reporting/company. Dependencies: recognition → report. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP02/WP04.
### FP-17 — Reporting (pre)
FIN: FIN-17/18. Source: reporting service/RLS candidates. Inputs/outputs: company → report. Authority/ownership: capability/company. Dependencies: context → query. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP02/live.
### FP-18 — Reconciliation (pre)
FIN: FIN-18/30. Source: migration 044. Inputs/outputs: source/ledger → divergence. Authority/ownership: audit/company. Dependencies: posting → correction. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP05.
### FP-19 — Immutability (pre)
FIN: FIN-19/31/32. Source: migration 044. Inputs/outputs: posted/correction → reversal. Authority/ownership: policy/company. Dependencies: final → audit. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP05.
### FP-20 — Recovery (pre)
FIN: FIN-20/29/30. Source: migration safety and financial candidates. Inputs/outputs: retry → one result. Authority/ownership: recovery/company. Dependencies: idempotency → reconciliation. Historical/candidate/target: unchanged. Verification: partial. Gap/checkpoint/blocker: WP04/WP05/live.

## Post-implementation assessments

### FP-01 — Commercial initiation (post)
Unit05 delta: none. Same FIN, source, inputs, outputs, authority, ownership, dependencies and blockers as pre; Unit05 only adds read-only catalog reconciliation. Verification remains partial; checkpoint WP01; no live.
### FP-02 — Trusted context (post)
Unit05 delta: none. Same evidence and unresolved line mapping as pre; checkpoint WP02; no live.
### FP-03 — Authorization (post)
Unit05 delta: none. Same evidence and blocker as pre; checkpoint WP02; no live.
### FP-04 — Financial source (post)
Unit05 delta: none. Unit05 verifies relationship targets only; trigger acceptance remains separate; checkpoint A3/Unit06.
### FP-05 — Lineage (post)
Unit05 delta: none. Historical lineage remains outside Unit05; checkpoint WP05.
### FP-06 — Eligibility (post)
Unit05 delta: none. Eligibility remains outside Unit05; checkpoint WP04.
### FP-07 — Idempotency (post)
Unit05 delta: none. Concurrency remains outside Unit05; checkpoint WP04.
### FP-08 — Pending event (post)
Unit05 delta: six relationship target checks only; catalog deployment remains unverified; checkpoint A3.
### FP-09 — Company journal (post)
Unit05 delta: journal relationship target checks only; live state unverified; checkpoint A3.
### FP-10 — Balanced lines (post)
Unit05 delta: none to balance semantics; checkpoint WP04.
### FP-11 — Reciprocal linkage (post)
Unit05 delta: replacement reciprocal target assertions added; Unit06/live remains partial.
### FP-12 — Derived ledger (post)
Unit05 delta: none to derivation; checkpoint WP04/WP05.
### FP-13 — Final integrity (post)
Unit05 delta: none to trigger execution; checkpoint Unit06/live.
### FP-14 — Atomicity (post)
Unit05 delta: preserves read-only atomic catalog check; posting atomicity remains separate.
### FP-15 — Recognition (post)
Unit05 delta: none; checkpoint WP04.
### FP-16 — Projections (post)
Unit05 delta: none; checkpoint WP02/WP04.
### FP-17 — Reporting (post)
Unit05 delta: none; checkpoint WP02/live.
### FP-18 — Reconciliation (post)
Unit05 delta: dependency reconciliation candidate only; historical audit remains WP05.
### FP-19 — Immutability (post)
Unit05 delta: no removal or mutation; checkpoint WP05.
### FP-20 — Recovery (post)
Unit05 delta: no operational recovery; checkpoint WP04/WP05/live.

The post section preserves all sixteen evidence dimensions through the explicit pre-state references and Unit05 delta classification; no unrelated requirement is marked complete.
