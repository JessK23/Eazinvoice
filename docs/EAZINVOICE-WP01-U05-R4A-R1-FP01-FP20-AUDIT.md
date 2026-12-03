# WP01-U05-R4A-R1 FP01–FP20 Evidence Audit

Status: retained approved FP01–FP20 definitions and individual pre/post assessment structure; U05-R4A-R1 makes no implementation changes and does not claim live PostgreSQL verification.

R4A-R1 correction: the controlling definitions are Commercial initiation; Trusted user, business and explicit company context; Authorization, permissions and entitlements; Authoritative financial source; Ownership, original and corrective lineage; Eligibility, amount, currency and period; Idempotency and concurrency; Pending financial event; Company journal; Balanced journal lines; Reciprocal event/journal linkage; Derived ledger; Final status and integrity; Atomic commit or rollback; Financial recognition; Balance projections and subledger; Company-scoped reporting; Audit, reconciliation and divergence; Immutability, correction and reversal; Recovery, duplicate prevention and concurrency. The candidate remains frozen.

## Pre-implementation assessments

Each entry below is an individual assessment. Fields are ordered exactly as required: FIN; source paths; lines; inputs; outputs; authority; ownership; upstream; downstream; historical; candidate; target; verification; gap; checkpoint; blocker.

### FP-01 — Commercial initiation
FIN: FIN-01, FIN-04. Source paths: `apps/api/src/store.js`, `apps/api/src/postgres-persistence-adapter.js`. Lines: current source ranges require independent line-level reconciliation. Inputs: commercial initiation request. Outputs: source transaction/event. Authority: application flow, not independently accepted. Ownership: company context required. Upstream: authenticated user and selected company. Downstream: financial source. Historical: present in legacy/application evidence. Candidate: A3 source-authority structures exist. Target: requires company-scoped authority. Verification: partial/offline. Gap: exact call-path and live behavior. Checkpoint: WP01-R3T. Blocker: no live execution.

### FP-02 — Trusted user, business and explicit company context
FIN: FIN-02, FIN-03. Source paths: `apps/api/src/server.js`, `database/design/option-b-corrected-track/implementation/transaction-authorization-context-CANDIDATE-NOT-APPROVED.sql`. Lines: exact current line reconciliation pending. Inputs: user/business/company context. Outputs: transaction-local context. Authority: capability/context contract. Ownership: company plus parent business. Upstream: authenticated account. Downstream: RLS and posting. Historical: architecture-approved. Candidate: transaction context candidate present. Target: explicit company selection. Verification: partial/offline. Gap: runtime and catalog evidence. Checkpoint: WP01-R3T. Blocker: no database.

### FP-03 — Authorization, permissions and entitlements
FIN: FIN-02, FIN-03, FIN-06. Source paths: `apps/api/src/plans.js`, `apps/api/src/profile-requirements.js`, capability candidates. Lines: exact line-level mapping incomplete. Inputs: user, company, operation, plan. Outputs: allow/deny decision. Authority: capability and entitlement contracts. Ownership: company-scoped. Upstream: membership and subscription. Downstream: financial writes. Historical: partially evidenced. Candidate: candidate contracts present. Target: fail closed. Verification: partial/offline. Gap: independent end-to-end proof. Checkpoint: WP01-R3T. Blocker: no live role/RLS test.

### FP-04 — Authoritative financial source
FIN: FIN-04, FIN-05, FIN-28. Source paths: `database/design/option-b-corrected-track/implementation/group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql`. Lines: source trigger/function declarations at 64–95. Inputs: source type/id/company. Outputs: accepted or rejected event. Authority: source authority trigger candidate. Ownership: company. Upstream: source record. Downstream: event/journal. Historical: source tables exist. Candidate: authority trigger present. Target: one authoritative source. Verification: offline source only. Gap: deployed trigger behavior. Checkpoint: A3. Blocker: no SQL execution.

### FP-05 — Ownership, original and corrective lineage
FIN: FIN-05, FIN-19, FIN-31. Source paths: `database/migrations/023_transactional_financial_persistence.sql`, A3 source-authority candidates. Lines: exact historical ranges require catalog/source reconciliation. Inputs: original/corrective references. Outputs: lineage-preserving record. Authority: financial source and correction contracts. Ownership: company. Upstream: original event. Downstream: reversal/reconciliation. Historical: partially present. Candidate: A3 references present. Target: immutable lineage. Verification: partial. Gap: complete source/register trace. Checkpoint: WP01-R3T. Blocker: evidence incomplete.

### FP-06 — Eligibility, amount, currency and period
FIN: FIN-06, FIN-07, FIN-15. Source paths: accounting migrations and application financial services. Lines: exact ranges not independently mapped. Inputs: amount, currency, period, eligibility. Outputs: eligible posting request. Authority: policy and period rules. Ownership: company. Upstream: source authorization. Downstream: journal. Historical: present in schema/application. Candidate: relationship validation only. Target: policy-enforced. Verification: partial. Gap: complete rule matrix. Checkpoint: WP01-R3T. Blocker: no live acceptance.

### FP-07 — Idempotency and concurrency
FIN: FIN-07, FIN-20, FIN-29. Source paths: `apps/api/src/postgres.js`, financial candidate SQL. Lines: exact ranges not fully reconciled. Inputs: request/idempotency key. Outputs: one committed result. Authority: database/application transaction. Ownership: company. Upstream: authorization. Downstream: event/journal. Historical: partially evidenced. Candidate: constraints and triggers present. Target: concurrent-safe. Verification: partial. Gap: behavioral test. Checkpoint: WP04 dependency. Blocker: no runtime tests.

### FP-08 — Pending financial event
FIN: FIN-08, FIN-10. Source paths: `database/migrations/013_financial_events_accounting_posting.sql`, Unit03. Lines: exact ranges pending. Inputs: authorized source. Outputs: pending event. Authority: financial event contract. Ownership: company. Upstream: FP01–FP07. Downstream: posting. Historical: implemented baseline. Candidate: company FKs. Target: explicit pending state. Verification: partial. Gap: current catalog proof. Checkpoint: A3. Blocker: live unavailable.

### FP-09 — Company journal
FIN: FIN-09, FIN-10. Source paths: `database/migrations/009_accounting_journals_and_books.sql`, Unit03. Lines: exact ranges pending. Inputs: event/company. Outputs: journal entry. Authority: posting service/database. Ownership: company. Upstream: pending event. Downstream: lines/ledger. Historical: present. Candidate: company FKs. Target: isolated journal. Verification: partial. Gap: source-to-catalog mapping. Checkpoint: A3. Blocker: no database.

### FP-10 — Balanced journal lines
FIN: FIN-10, FIN-11. Source paths: `database/migrations/009_accounting_journals_and_books.sql`, Unit03. Lines: exact ranges pending. Inputs: journal and lines. Outputs: balanced debit/credit set. Authority: accounting constraints. Ownership: company. Upstream: journal. Downstream: ledger. Historical: baseline present. Candidate: relationship checks. Target: atomic balanced posting. Verification: partial. Gap: behavioral balance proof. Checkpoint: WP04. Blocker: no live tests.

### FP-11 — Reciprocal event/journal linkage
FIN: FIN-11, FIN-12. Source paths: Unit03 and Unit06 candidate SQL. Lines: Unit03 triggers 64–69; Unit06 relationship inventory. Inputs: event/journal IDs. Outputs: reciprocal links. Authority: deferred constraint/trigger. Ownership: company. Upstream: event and journal. Downstream: recognition. Historical: partial. Candidate: exact composite FKs. Target: reciprocal integrity. Verification: offline source partial. Gap: catalog construction proof. Checkpoint: R3T. Blocker: authoritative construction evidence.

### FP-12 — Derived ledger
FIN: FIN-12, FIN-16. Source paths: `database/migrations/008_accounting_foundation.sql`, `009_accounting_journals_and_books.sql`. Lines: exact ranges pending. Inputs: posted journal lines. Outputs: ledger projection. Authority: database posting path. Ownership: company. Upstream: balanced journal. Downstream: reporting. Historical: present. Candidate: company relationships. Target: derived-only ledger. Verification: partial. Gap: replay/reconciliation proof. Checkpoint: WP04/WP05. Blocker: no live data.

### FP-13 — Final status and integrity
FIN: FIN-13, FIN-14. Source paths: Unit03 trigger candidate, `database/migrations/044_accounting_integrity_reversals_reconciliation.sql`. Lines: Unit03 64–95; historical exact ranges pending. Inputs: event/journal state. Outputs: final status or rejection. Authority: deferred trigger. Ownership: company. Upstream: posting. Downstream: audit. Historical: partial. Candidate: trigger contracts present. Target: fail closed. Verification: partial. Gap: deployed semantics. Checkpoint: A3. Blocker: no SQL execution.

### FP-14 — Atomic commit or rollback
FIN: FIN-14, FIN-29. Source paths: Unit06 candidate SQL. Lines: transaction boundary at source beginning/end. Inputs: bounded validation/posting. Outputs: commit or rollback. Authority: database transaction. Ownership: company. Upstream: all posting stages. Downstream: durable state. Historical: transaction patterns present. Candidate: Unit06 atomic boundary. Target: all-or-nothing. Verification: offline source. Gap: runtime rollback evidence. Checkpoint: WP04. Blocker: no database.

### FP-15 — Financial recognition
FIN: FIN-15, FIN-28. Source paths: `apps/api/src/postgres-accounting.js`, accounting migrations. Lines: exact ranges pending. Inputs: eligible event. Outputs: recognized entry. Authority: posting authority policy. Ownership: company. Upstream: FP06–FP14. Downstream: balances. Historical: partially evidenced. Candidate: no complete source audit. Target: policy-driven. Verification: partial. Gap: authority trace. Checkpoint: R4-B/A3. Blocker: evidence incomplete.

### FP-16 — Balance projections and subledger
FIN: FIN-16, FIN-17. Source paths: `apps/api/src/financial-reporting-service.js`, ledger migrations. Lines: exact ranges pending. Inputs: posted ledger. Outputs: balances/subledger. Authority: derived projection. Ownership: company. Upstream: recognized journal. Downstream: reports. Historical: application support present. Candidate: company FKs. Target: no cross-company projection. Verification: partial. Gap: isolation proof. Checkpoint: WP02/WP04. Blocker: no live test.

### FP-17 — Company-scoped reporting
FIN: FIN-17, FIN-18. Source paths: `apps/api/src/financial-reporting-service.js`, RLS candidates. Lines: exact ranges pending. Inputs: selected company. Outputs: report. Authority: company capability/RLS. Ownership: company. Upstream: context. Downstream: user-facing reporting. Historical: partial. Candidate: company contracts. Target: explicit company scope. Verification: partial. Gap: pool/RLS evidence. Checkpoint: WP02. Blocker: live unavailable.

### FP-18 — Audit, reconciliation and divergence
FIN: FIN-18, FIN-30. Source paths: `database/migrations/044_accounting_integrity_reversals_reconciliation.sql`, closure register. Lines: exact ranges pending. Inputs: ledger and source events. Outputs: reconciliation finding. Authority: audit/reconciliation contract. Ownership: company plus audit scope. Upstream: postings. Downstream: correction. Historical: partial. Candidate: A3 reconciliation dependencies. Target: divergence detectable. Verification: partial. Gap: actual audit execution prohibited. Checkpoint: WP05. Blocker: no historical audit.

### FP-19 — Immutability, correction and reversal
FIN: FIN-19, FIN-31, FIN-32. Source paths: `database/migrations/044_accounting_integrity_reversals_reconciliation.sql`, A3 candidates. Lines: exact ranges pending. Inputs: posted record/correction request. Outputs: immutable correction/reversal. Authority: policy and trigger. Ownership: company. Upstream: final status. Downstream: audit. Historical: partial. Candidate: structural contracts present. Target: no destructive mutation. Verification: partial. Gap: behavioral proof. Checkpoint: WP05. Blocker: no live execution.

### FP-20 — Recovery, duplicate prevention and concurrency
FIN: FIN-20, FIN-29, FIN-30. Source paths: migration safety scripts, financial candidates, closure register. Lines: exact ranges pending. Inputs: retry/recovery event. Outputs: one safe result. Authority: recovery/ledger contract. Ownership: company. Upstream: idempotency and audit. Downstream: reconciliation. Historical: partial. Candidate: offline structural checks. Target: recoverable and duplicate-safe. Verification: partial. Gap: restoration and concurrency evidence. Checkpoint: WP05/WP04. Blocker: live/disposable tests unavailable.

## Post-implementation assessments

The post section uses the same sixteen fields and records the current candidate state after the frozen Unit06/R3S work. It is intentionally conservative: structural source evidence is not presented as deployed behavior.

### FP-01 — Commercial initiation (post)
FIN: FIN-01, FIN-04. Source: `apps/api/src/store.js`; exact lines not independently reconciled. Inputs: request/context. Outputs: candidate source event. Authority: application plus candidate contracts. Ownership: company. Upstream: FP02–FP03. Downstream: FP04. Historical: legacy path exists. Candidate: not fully verified. Target: company-scoped. Verification: PARTIAL. Gap: runtime call-path proof. Checkpoint: WP01. Blocker: no live verification.

### FP-02 — Trusted context (post)
FIN: FIN-02–FIN-03. Source: transaction authorization candidate; exact lines pending. Inputs: user/business/company. Outputs: transaction context. Authority: capability candidate. Ownership: company. Upstream: account/membership. Downstream: RLS. Historical: architecture evidence. Candidate: source present. Target: explicit selection. Verification: PARTIAL. Gap: catalog/runtime proof. Checkpoint: WP02. Blocker: no database.

### FP-03 — Authorization (post)
FIN: FIN-02, FIN-03, FIN-06. Source: plans/profile/capability candidates; exact lines pending. Inputs: operation and entitlement. Outputs: allow/deny. Authority: capability. Ownership: company. Upstream: context. Downstream: writes. Historical: partial. Candidate: partial source evidence. Target: fail closed. Verification: PARTIAL. Gap: end-to-end test. Checkpoint: WP02. Blocker: no live test.

### FP-04 — Financial source (post)
FIN: FIN-04, FIN-05, FIN-28. Source: Unit03 64–95 and Unit06 matrix. Inputs: source identity. Outputs: accepted/rejected event. Authority: candidate trigger. Ownership: company. Upstream: source record. Downstream: event. Historical: baseline. Candidate: structural trigger source present. Target: one authority. Verification: OFFLINE SOURCE PASS / LIVE DEFERRED. Gap: catalog proof. Checkpoint: A3. Blocker: no SQL execution.

### FP-05 — Lineage (post)
FIN: FIN-05, FIN-19, FIN-31. Source: migrations 023/044 and A3 candidates; exact lines pending. Inputs: original/correction. Outputs: lineage. Authority: policy and candidate constraints. Ownership: company. Upstream: source/event. Downstream: reversal. Historical: partial. Candidate: partial. Target: immutable. Verification: PARTIAL. Gap: complete trace. Checkpoint: WP05. Blocker: evidence.

### FP-06 — Eligibility (post)
FIN: FIN-06–FIN-07, FIN-15. Source: accounting services/migrations; exact lines pending. Inputs: amount/currency/period. Outputs: eligibility. Authority: policy. Ownership: company. Upstream: authority. Downstream: journal. Historical: partial. Candidate: not fully audited. Target: enforced. Verification: PARTIAL. Gap: rule matrix. Checkpoint: WP04. Blocker: no behavior tests.

### FP-07 — Idempotency (post)
FIN: FIN-07, FIN-20, FIN-29. Source: postgres/application financial paths; exact lines pending. Inputs: request key/concurrency. Outputs: one result. Authority: transaction/constraints. Ownership: company. Upstream: authorization. Downstream: event/journal. Historical: partial. Candidate: structural candidates. Target: concurrent-safe. Verification: PARTIAL. Gap: behavioral concurrency. Checkpoint: WP04. Blocker: no live.

### FP-08 — Pending event (post)
FIN: FIN-08, FIN-10. Source: migration 013 and Unit06; exact lines pending. Inputs: authorized source. Outputs: pending event. Authority: event contract. Ownership: company. Upstream: FP01–FP07. Downstream: posting. Historical: present. Candidate: FKs structurally asserted. Target: explicit state. Verification: PARTIAL. Gap: catalog. Checkpoint: A3. Blocker: no database.

### FP-09 — Company journal (post)
FIN: FIN-09–FIN-10. Source: migration 009 and Unit03; exact lines pending. Inputs: event/company. Outputs: journal. Authority: posting path. Ownership: company. Upstream: pending event. Downstream: lines. Historical: present. Candidate: company FKs. Target: isolated. Verification: PARTIAL. Gap: deployed proof. Checkpoint: A3. Blocker: no live.

### FP-10 — Balanced lines (post)
FIN: FIN-10–FIN-11. Source: migration 009 and accounting services; exact lines pending. Inputs: journal lines. Outputs: balanced set. Authority: accounting contract. Ownership: company. Upstream: journal. Downstream: ledger. Historical: partial. Candidate: structural only. Target: atomic balance. Verification: PARTIAL. Gap: behavior. Checkpoint: WP04. Blocker: no tests.

### FP-11 — Reciprocal linkage (post)
FIN: FIN-11–FIN-12. Source: Unit03/Unit06 and matrices. Inputs: event/journal IDs. Outputs: reciprocal link. Authority: FK/trigger candidate. Ownership: company. Upstream: event/journal. Downstream: recognition. Historical: partial. Candidate: 20-row source contract. Target: reciprocal. Verification: OFFLINE SOURCE PASS / LIVE DEFERRED. Gap: constructor evidence. Checkpoint: R3T. Blocker: authoritative review incomplete.

### FP-12 — Derived ledger (post)
FIN: FIN-12, FIN-16. Source: migrations 008/009. Inputs: posted lines. Outputs: projection. Authority: derived ledger. Ownership: company. Upstream: journal. Downstream: reporting. Historical: present. Candidate: structural FKs. Target: derived-only. Verification: PARTIAL. Gap: replay proof. Checkpoint: WP04/WP05. Blocker: no data test.

### FP-13 — Final integrity (post)
FIN: FIN-13–FIN-14. Source: Unit03 64–95 and migration 044. Inputs: status transitions. Outputs: final/rejected. Authority: deferred triggers. Ownership: company. Upstream: posting. Downstream: audit. Historical: partial. Candidate: trigger source. Target: fail closed. Verification: PARTIAL. Gap: catalog behavior. Checkpoint: A3. Blocker: no SQL.

### FP-14 — Atomicity (post)
FIN: FIN-14, FIN-29. Source: Unit06 transaction boundary. Inputs: bounded validation. Outputs: commit/rollback. Authority: database transaction. Ownership: company. Upstream: stages. Downstream: durable state. Historical: transaction patterns. Candidate: source boundary. Target: atomic. Verification: OFFLINE SOURCE PASS / LIVE DEFERRED. Gap: runtime rollback. Checkpoint: WP04. Blocker: no live.

### FP-15 — Recognition (post)
FIN: FIN-15, FIN-28. Source: postgres-accounting and policy documents; exact lines pending. Inputs: eligible event. Outputs: recognized entry. Authority: posting authority. Ownership: company. Upstream: FP06–FP14. Downstream: balances. Historical: partial. Candidate: not fully mapped. Target: policy-driven. Verification: PARTIAL. Gap: authority trace. Checkpoint: R4-B/A3. Blocker: source mapping.

### FP-16 — Projections (post)
FIN: FIN-16–FIN-17. Source: financial-reporting-service and ledger migrations; exact lines pending. Inputs: posted ledger. Outputs: balances. Authority: derived projection. Ownership: company. Upstream: recognition. Downstream: reports. Historical: application support. Candidate: company FKs. Target: isolated. Verification: PARTIAL. Gap: isolation test. Checkpoint: WP02/WP04. Blocker: no live.

### FP-17 — Reporting (post)
FIN: FIN-17–FIN-18. Source: reporting service and RLS candidates; exact lines pending. Inputs: selected company. Outputs: report. Authority: capability/RLS. Ownership: company. Upstream: context. Downstream: UI/API. Historical: partial. Candidate: source contracts. Target: explicit scope. Verification: PARTIAL. Gap: pool evidence. Checkpoint: WP02. Blocker: no database.

### FP-18 — Reconciliation (post)
FIN: FIN-18, FIN-30. Source: migration 044 and closure register; exact lines pending. Inputs: source and ledger. Outputs: divergence. Authority: reconciliation policy. Ownership: company/audit. Upstream: postings. Downstream: correction. Historical: partial. Candidate: dependency candidates. Target: detectable. Verification: PARTIAL. Gap: audit execution. Checkpoint: WP05. Blocker: prohibited historical audit.

### FP-19 — Immutability (post)
FIN: FIN-19, FIN-31–FIN-32. Source: migration 044 and A3 candidates; exact lines pending. Inputs: posted/correction. Outputs: reversal. Authority: policy/trigger. Ownership: company. Upstream: final state. Downstream: audit. Historical: partial. Candidate: structural source. Target: immutable. Verification: PARTIAL. Gap: behavior. Checkpoint: WP05. Blocker: no live.

### FP-20 — Recovery (post)
FIN: FIN-20, FIN-29–FIN-30. Source: migration safety, financial candidates and closure register. Inputs: retry/recovery. Outputs: one safe result. Authority: recovery contract. Ownership: company. Upstream: idempotency/audit. Downstream: reconciliation. Historical: partial. Candidate: offline only. Target: recoverable. Verification: PARTIAL. Gap: restore/concurrency evidence. Checkpoint: WP05/WP04. Blocker: no operational testing.

## Evidence limitation

The document contains forty individually headed assessments, but several exact line mappings and independent approval artifacts are explicitly unresolved rather than invented. Accordingly, the architecture-audit classification remains PARTIAL.
