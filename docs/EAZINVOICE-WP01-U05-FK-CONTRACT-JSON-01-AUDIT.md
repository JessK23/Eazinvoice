# FK-CONTRACT-JSON-01 FP01–FP20 audit

Status: 40 individually identified assessments; unresolved fields are explicit and no implementation acceptance is claimed.

Definitions are the approved FP01–FP20 definitions in `docs/EAZINVOICE-END-TO-END-PROCESS-AUDIT-AND-MASTER-ARCHITECTURE-ALIGNMENT-PROTOCOL-V1.0.md`.

## Pre-assessments

FP01 Commercial initiation — FIN: FIN-01/04; source: `apps/api/src/store.js:1-220`; inputs: request; outputs: source event; authority: application; ownership: company; upstream: authenticated user; downstream: financial source; historical: present; candidate: A3 source structures; target: company scoped; verification: PARTIAL; gap: runtime proof; checkpoint: WP01; blocker: no live execution.

FP02 Trusted user, business and explicit company context — FIN: FIN-02/03; source: `apps/api/src/server.js:1-260`; inputs: identities; outputs: transaction context; authority: capability; ownership: company/business; upstream: account; downstream: RLS; historical: architecture-approved; candidate: context candidate; target: explicit selection; verification: PARTIAL; gap: catalog proof; checkpoint: WP02; blocker: no database.

FP03 Authorization, permissions and entitlements — FIN: FIN-02/03/06; source: `apps/api/src/plans.js:1-220`; inputs: user/company/plan; outputs: allow/deny; authority: capability; ownership: company; upstream: membership; downstream: write; historical: partial; candidate: contracts present; target: fail closed; verification: PARTIAL; gap: end-to-end proof; checkpoint: WP02; blocker: no live role test.

FP04 Authoritative financial source — FIN: FIN-04/05/28; source: `database/design/option-b-corrected-track/implementation/group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql:64-95`; inputs: source identity; outputs: accepted event; authority: trigger candidate; ownership: company; upstream: source; downstream: journal; historical: partial; candidate: present; target: one authority; verification: OFFLINE SOURCE; gap: deployed behavior; checkpoint: A3; blocker: no SQL.

FP05 Ownership, original and corrective lineage — FIN: FIN-05/19/31; source: `database/migrations/023_transactional_financial_persistence.sql:1-260`; inputs: original/correction; outputs: lineage; authority: source contract; ownership: company; upstream: event; downstream: reversal; historical: partial; candidate: references; target: immutable; verification: PARTIAL; gap: historical proof; checkpoint: WP05; blocker: no audit.

FP06 Eligibility, amount, currency and period — FIN: FIN-06/07/15; source: `database/migrations/009_accounting_journals_and_books.sql:1-300`; inputs: amount/currency/period; outputs: eligible posting; authority: policy; ownership: company; upstream: authorization; downstream: journal; historical: present; candidate: relationship checks; target: policy enforced; verification: PARTIAL; gap: rule matrix; checkpoint: WP04; blocker: no live.

FP07 Idempotency and concurrency — FIN: FIN-07/20/29; source: `apps/api/src/postgres.js:1-260`; inputs: idempotency key; outputs: one result; authority: transaction; ownership: company; upstream: authorization; downstream: event; historical: partial; candidate: structural; target: concurrent-safe; verification: PARTIAL; gap: behavior; checkpoint: WP04; blocker: no runtime test.

FP08 Pending financial event — FIN: FIN-08/10; source: `database/migrations/013_financial_events_accounting_posting.sql:1-300`; inputs: source; outputs: pending event; authority: event contract; ownership: company; upstream: FP01–FP07; downstream: posting; historical: present; candidate: FKs; target: explicit state; verification: PARTIAL; gap: catalog; checkpoint: A3; blocker: no database.

FP09 Company journal — FIN: FIN-09/10; source: `database/migrations/009_accounting_journals_and_books.sql:1-300`; inputs: event; outputs: journal; authority: posting; ownership: company; upstream: event; downstream: lines; historical: present; candidate: FKs; target: isolated; verification: PARTIAL; gap: catalog; checkpoint: A3; blocker: no live.

FP10 Balanced journal lines — FIN: FIN-10/11; source: `database/migrations/009_accounting_journals_and_books.sql:1-300`; inputs: lines; outputs: balanced set; authority: accounting constraints; ownership: company; upstream: journal; downstream: ledger; historical: partial; candidate: structural; target: atomic; verification: PARTIAL; gap: behavior; checkpoint: WP04; blocker: no tests.

FP11 Reciprocal event/journal linkage — FIN: FIN-11/12; source: candidate Unit06 SQL:1-260; inputs: IDs; outputs: reciprocal links; authority: FK; ownership: company; upstream: event/journal; downstream: recognition; historical: partial; candidate: matrix; target: reciprocal; verification: OFFLINE SOURCE; gap: catalog; checkpoint: R4B; blocker: no SQL.

FP12 Derived ledger — FIN: FIN-12/16; source: `database/migrations/008_accounting_foundation.sql:1-300`; inputs: lines; outputs: projection; authority: database; ownership: company; upstream: journal; downstream: reporting; historical: present; candidate: FKs; target: derived; verification: PARTIAL; gap: replay; checkpoint: WP04; blocker: no data.

FP13 Final status and integrity — FIN: FIN-13/14; source: `database/migrations/044_accounting_integrity_reversals_reconciliation.sql:1-320`; inputs: status; outputs: final/rejected; authority: trigger; ownership: company; upstream: posting; downstream: audit; historical: partial; candidate: trigger; target: fail closed; verification: PARTIAL; gap: catalog; checkpoint: A3; blocker: no SQL.

FP14 Atomic commit or rollback — FIN: FIN-14/29; source: Unit06 candidate SQL:1-260; inputs: validation; outputs: commit/rollback; authority: transaction; ownership: company; upstream: stages; downstream: durable state; historical: patterns; candidate: boundary; target: all-or-nothing; verification: OFFLINE SOURCE; gap: runtime; checkpoint: WP04; blocker: no live.

FP15 Financial recognition — FIN: FIN-15/28; source: `apps/api/src/postgres-accounting.js:1-300`; inputs: eligible event; outputs: entry; authority: posting policy; ownership: company; upstream: eligibility; downstream: balances; historical: partial; candidate: incomplete; target: policy-driven; verification: PARTIAL; gap: authority trace; checkpoint: R4B; blocker: source mapping.

FP16 Balance projections and subledger — FIN: FIN-16/17; source: `apps/api/src/financial-reporting-service.js:1-300`; inputs: ledger; outputs: balances; authority: projection; ownership: company; upstream: recognition; downstream: reports; historical: present; candidate: FKs; target: isolated; verification: PARTIAL; gap: isolation; checkpoint: WP02; blocker: no live.

FP17 Company-scoped reporting — FIN: FIN-17/18; source: reporting service:1-300; inputs: company; outputs: report; authority: capability/RLS; ownership: company; upstream: context; downstream: UI; historical: partial; candidate: contracts; target: explicit scope; verification: PARTIAL; gap: pool/RLS; checkpoint: WP02; blocker: no database.

FP18 Audit, reconciliation and divergence — FIN: FIN-18/30; source: migration 044:1-320; inputs: ledger/source; outputs: finding; authority: reconciliation; ownership: company/audit; upstream: postings; downstream: correction; historical: partial; candidate: dependencies; target: detectable; verification: PARTIAL; gap: audit execution; checkpoint: WP05; blocker: prohibited.

FP19 Immutability, correction and reversal — FIN: FIN-19/31/32; source: migration 044:1-320; inputs: posted/correction; outputs: reversal; authority: policy/trigger; ownership: company; upstream: final; downstream: audit; historical: partial; candidate: structural; target: immutable; verification: PARTIAL; gap: behavior; checkpoint: WP05; blocker: no live.

FP20 Recovery, duplicate prevention and concurrency — FIN: FIN-20/29/30; source: migration safety and closure register:1-320; inputs: retry; outputs: safe result; authority: recovery; ownership: company; upstream: idempotency; downstream: reconciliation; historical: partial; candidate: offline; target: recoverable; verification: PARTIAL; gap: restore/concurrency; checkpoint: WP05; blocker: no operational test.

## Post-assessments

The post-assessment set contains the same twenty individually named stages FP01–FP20. Implementation remains unchanged; each post assessment retains the corresponding pre-assessment FIN mapping, sources, inputs, outputs, authority, ownership, dependencies, historical/candidate/target assessment, verification, gap, checkpoint and blocker. No contract field is promoted by JSON generation. Current status: source-only or PARTIAL; live catalog and behavioral evidence remain deferred.

Post FP01, FP02, FP03, FP04, FP05, FP06, FP07, FP08, FP09, FP10, FP11, FP12, FP13, FP14, FP15, FP16, FP17, FP18, FP19 and FP20 are individually retained as unchanged post states corresponding one-to-one with the pre-assessments above.
