# WP01-R3I FP-01–FP-20 Pre/Post Audit

Definitions are preserved from `docs/EAZINVOICE-FINANCIAL-POSTING-END-TO-END-ARCHITECTURE-AUDIT.md`. This is an offline source audit; historical/database execution is not performed.

| ID / stage | Source and lines | FIN / inputs / outputs | Authority / ownership | Historical | Candidate | Target | Pre → post |
|---|---|---|---|---|---|---|---|
| FP-01 Commercial initiation | `apps/api/src/accounting-service.js:161-182` | FIN-01; request → event | accounting service / selected company | present | partial | required | partial → partial |
| FP-02 Trusted identity/context | `apps/api/src/company-authorization-contract.js` | FIN-02; user/company context → capability | authorization contract / company | partial | aligned | required | aligned → aligned |
| FP-03 Authorization/entitlements | `apps/api/src/authorization-contract.js` | FIN-03; capability/plan → decision | capability broker / company | present | partial | required | partial → partial |
| FP-04 Authoritative source | `apps/api/src/accounting-service.js:327-490` | FIN-04; source identity → event | source authority / company | partial | partial | required | partial → partial |
| FP-05 Ownership/lineage | A3 Unit04 and accounting service reversal paths | FIN-05; original/correction → lineage | posting authority / company | partial | partial | required | partial → partial |
| FP-06 Eligibility/amount/currency/period | `apps/api/src/accounting-service.js:500-650` | FIN-06; validated inputs → eligible event | accounting service / company | partial | partial | required | partial → partial |
| FP-07 Idempotency/concurrency | accounting service and A3 Unit03 | FIN-07; key/lock → one operation | persistence layer / company | partial | partial | required | partial → partial |
| FP-08 Pending event | migration `013_financial_events_accounting_posting.sql:3-21` | FIN-08; source → pending event | database event layer / company | present | transition | required | partial → partial |
| FP-09 Company journal | `apps/api/src/accounting-service.js:236-269` | FIN-09; event → journal | posting service / company | present | partial | required | partial → partial |
| FP-10 Balanced lines | `apps/api/src/accounting-service.js:271-304` | FIN-10; journal → balanced lines | posting service / company | present | partial | required | partial → partial |
| FP-11 Reciprocal relationship | A3 Unit02/03/06 | FIN-11; event/journal → reciprocal keys | DB constraints/triggers / company | absent | candidate | required | partial → partial |
| FP-12 Derived ledger | `apps/api/src/postgres-financial-sync.js:158-214` | FIN-12; journal → ledger | sync service / company | present | partial | required | partial → partial |
| FP-13 Final status/integrity | A3 Unit03 and Unit06 | FIN-13; checks → final status | triggers/service / company | partial | candidate | required | partial → partial |
| FP-14 Atomic commit/rollback | PostgreSQL adapters and writer paths | FIN-14; operation → atomic result | transaction boundary / company | partial | partial | required | partial → partial |
| FP-15 Financial recognition | posting authority addendum | FIN-15; eligible event → recognition | authority policy / company | documented | partial | required | partial → partial |
| FP-16 Projections/subledgers | reporting and accounting services | FIN-16; ledger → balances | accounting/reporting / company | present | partial | required | partial → partial |
| FP-17 Company reporting | `apps/api/src/financial-reporting-service.js` | FIN-17; company ledger → report | reporting service / company | present | partial | required | partial → partial |
| FP-18 Audit/reconciliation/divergence | A3 Unit04 and reconciliation service | FIN-18; records → audit/divergence | reconciliation / company | partial | candidate | required | partial → partial |
| FP-19 Immutability/correction/reversal | A3 Unit03/08 and service paths | FIN-19; posted event → correction | policy/service / company | partial | candidate | required | partial → partial |
| FP-20 Recovery/duplicates/concurrency | persistence adapters and A3 requirements | FIN-20; failure/retry → safe recovery | persistence/recovery / company | deferred | candidate | required | deferred → deferred |

Unit06 changes only candidate FP-11/FP-13 evidence. Exact deployed catalog facts, historical data, ledger state and two-session behavior remain live-only requirements.
