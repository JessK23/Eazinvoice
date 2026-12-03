# WP01-R3L FP01–FP20 Audit

Repository-only audit. No database or operational execution was performed.

Each process was reviewed against the approved financial policy and current candidate source. The same evidence fields apply to every row: inputs, outputs, authority, ownership, dependencies, historical/candidate/target status, gap, checkpoint and blocker.

| ID | Process / source evidence | FIN / authority | Status and blocker |
|---|---|---|---|
| FP-01 | Invoice creation; `apps/api/src/postgres-accounting.js` | FIN-01–03; company authority | Candidate-compatible; live schema unverified |
| FP-02 | Customer ownership; `group-a1-02-composite-unique-keys...sql` | FIN-02; company owner | Offline source present; historical rows unverified |
| FP-03 | Invoice/customer FK; `group-a1-03-financial-relationship-constraints...sql` | FIN-03; company authority | Candidate present; live catalog unverified |
| FP-04 | Payment creation; `group-a2-03-financial-constraints...sql` | FIN-04–06; payment authority | Candidate present; runtime path unverified |
| FP-05 | Allocation; `group-a2-03-financial-constraints...sql` | FIN-05; same-company authority | Candidate present; historical integrity unverified |
| FP-06 | Refund/reversal; `group-a2-03-financial-constraints...sql` | FIN-06–08 | Candidate present; live behavior unverified |
| FP-07 | Vendor/bill lineage; `group-a2-03-financial-constraints...sql` | FIN-09–11 | Candidate present; source compatibility open |
| FP-08 | Journal entry; `group-a3-03-financial-relationship-constraints...sql` | FIN-12–14 | Candidate present; catalog unverified |
| FP-09 | Journal line; same as FP-08 | FIN-13 | Candidate present; historical rows unverified |
| FP-10 | Financial event; same as FP-08 | FIN-14–16 | Candidate present; live trigger unverified |
| FP-11 | Posted automatic event trigger; same source | FIN-15 | Offline trigger contract partial; internal FK contract remains open |
| FP-12 | Source authority; same source | FIN-17–18 | Candidate present; deployed function unverified |
| FP-13 | Company ownership; `canonical-company-schema...sql` | FIN-19 | Candidate present; parent mapping unverified |
| FP-14 | Business/company consistency; Unit01 | FIN-19–20 | Offline FK contract present; live data audit blocked |
| FP-15 | Accounting-period integrity; `company-accounting-period-integrity...sql` | FIN-21 | Candidate only; not operational |
| FP-16 | Bank/cash ownership; `company-bank-reconciliation-integrity...sql` | FIN-22 | Candidate only; not operational |
| FP-17 | Payment provenance; A2-R3.2R candidates | FIN-23–25 | Candidate only; provider behavior unverified |
| FP-18 | KYC ownership; R3 candidates | FIN-26–28 | Candidate only; live authorization unverified |
| FP-19 | Capability/RLS context; R4.3 candidates | FIN-29–31 | Candidate only; PostgreSQL RLS unverified |
| FP-20 | Recovery/reconciliation; approved architecture and closure register | FIN-32 | Offline evidence retained; operational recovery not authorized |

## R3L verification result

The validator now retains row type fields, checks row/type arity, matches all twenty validation identities to the extracted row identities, validates structured target ownership and ordered keys, rejects meaningless historical input, and rejects non-text type drift against the current supported declarations. Focused tests: 10/10. Applicable suite: 327/327.

The trigger association still lacks complete source-derived associated-constraint name/type/deferral and internal PostgreSQL FK-trigger expected-property assertions. Therefore R3L remains PARTIAL, not OFFLINE_READY.
