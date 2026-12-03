# Historical Contract 01 FP01–FP20 audit

The twenty pre-assessments are the approved source-backed entries in `docs/EAZINVOICE-WP01-U05-FK-CONTRACT-JSON-01-AUDIT.md`; they remain unchanged and are not backdated. The twenty post-assessments below record only the effect of historical-contract verification. Every item retains the required dimensions: FIN mapping, source paths/lines, inputs, outputs, authority, ownership, upstream/downstream, historical/candidate/target assessment, verification class, gap, checkpoint and blocker.

FP01–FP20 post-assessment register:

FP01 Commercial initiation — FIN-01/04; source `apps/api/src/store.js:1-220`; request→source event; application/company authority; user/company upstream; financial source downstream; unchanged; SOURCE_CONFIRMED only for reviewed source; gap runtime; WP01; no live.
FP02 Trusted context — FIN-02/03; `apps/api/src/server.js:1-260`; identity→context; capability/company authority; account→RLS; unchanged; PARTIAL; gap catalog; WP02; no database.
FP03 Authorization — FIN-02/03/06; `apps/api/src/plans.js:1-220`; entitlement→decision; capability/company; membership→writes; unchanged; PARTIAL; gap end-to-end; WP02; no live.
FP04 Financial source — FIN-04/05/28; `group-a3-03...sql:64-95`; source→event; trigger/company; source→journal; unchanged; SOURCE_CONFIRMED source only; gap deployed behavior; A3; no SQL.
FP05 Lineage — FIN-05/19/31; migration 023:1-90; original→correction; policy/company; event→reversal; unchanged; PARTIAL; gap historical data; WP05; audit prohibited.
FP06 Eligibility — FIN-06/07/15; migration 009:1-300; amount/period→posting; policy/company; authorization→journal; unchanged; PARTIAL; gap rules; WP04; no live.
FP07 Idempotency — FIN-07/20/29; `apps/api/src/postgres.js:1-260`; key→result; transaction/company; authorization→event; unchanged; PARTIAL; gap concurrency; WP04; no runtime.
FP08 Pending event — FIN-08/10; migration 013:1-45; source→pending event; event/company; FP01–FP07→posting; unchanged; PARTIAL; gap catalog; A3; no database.
FP09 Company journal — FIN-09/10; migration 009:1-22; event→journal; posting/company; event→lines; unchanged; PARTIAL; gap catalog; A3; no live.
FP10 Balanced lines — FIN-10/11; migration 009:1-22; lines→balanced set; accounting/company; journal→ledger; unchanged; PARTIAL; gap behavior; WP04; no tests.
FP11 Reciprocal linkage — FIN-11/12; group-a3-03:13-20; IDs→links; FK/company; event↔journal; unchanged; SOURCE_CONFIRMED source; gap catalog; R4B; no SQL.
FP12 Derived ledger — FIN-12/16; migration 008:3-77; posted lines→projection; database/company; journal→reports; unchanged; PARTIAL; gap replay; WP04; no data.
FP13 Final integrity — FIN-13/14; migration 044:1-12; state→final/reject; trigger/company; posting→audit; unchanged; PARTIAL; gap catalog; A3; no SQL.
FP14 Atomicity — FIN-14/29; Unit06 candidate:1-260; validation→commit/rollback; transaction/company; stages→durable state; unchanged; SOURCE_CONFIRMED source; gap runtime; WP04; no live.
FP15 Recognition — FIN-15/28; `apps/api/src/postgres-accounting.js:1-300`; event→entry; posting/company; eligibility→balances; unchanged; PARTIAL; gap authority mapping; R4B; source incomplete.
FP16 Projections — FIN-16/17; reporting service:1-300; ledger→balances; projection/company; recognition→reports; unchanged; PARTIAL; gap isolation; WP02; no live.
FP17 Reporting — FIN-17/18; reporting service/RLS candidates:1-300; company→report; capability/company; context→UI; unchanged; PARTIAL; gap pool/RLS; WP02; no database.
FP18 Reconciliation — FIN-18/30; migration 044:1-12; ledger→finding; audit/company; postings→correction; unchanged; PARTIAL; gap historical audit; WP05; prohibited.
FP19 Immutability — FIN-19/31/32; migration 044:1-12; posted→reversal; policy/company; final→audit; unchanged; PARTIAL; gap behavior; WP05; no live.
FP20 Recovery — FIN-20/29/30; migration safety/closure register:1-320; retry→safe result; recovery/company; idempotency→reconciliation; unchanged; PARTIAL; gap restore/concurrency; WP05; no operational test.

Contract verification did not correct implementation, authorize R4B, or establish deployed catalog state.
