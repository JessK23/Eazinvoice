# 19 — Current-state conflict/anomaly register

| ID | Area | Observed conflict/anomaly | Evidence | Consequence | Confidence |
|---|---|---|---|---|---|
| CUR-001 | Persistence | runtime store and normalized Postgres coexist with source-selection/fallback behavior | `persistence.js`, `postgres-*`, transition docs | different environments may read/write different authorities | HIGH |
| CUR-002 | KYC | registry references coexist with legacy company document arrays/files | `server.js` KYC helpers, `document-service.js` | representations can diverge if reconciliation fails | HIGH |
| CUR-003 | Documents | local and Azure providers coexist; provider mismatch is explicitly handled | storage adapters/service | historical documents may be inaccessible after provider switch | HIGH |
| CUR-004 | UI | web has many separate pages plus dynamic dashboard; mobile has another renderer | web file inventory, `mobile/app.js` | terminology/navigation can diverge | HIGH |
| CUR-005 | Lifecycle | invoice and PO have dedicated lifecycle endpoints; WO shares PO-style implementation and quotation/expense dedicated routes were not found | server route inventory | parity/coverage uncertain | MEDIUM |
| CUR-006 | Subscription | plan catalog, runtime subscription, and Postgres entitlement mirror are separate layers | `plans.js`, `server.js`, migration/docs | status mismatch is possible and explicitly audited | HIGH |
| CUR-007 | KYC/subscription | checkout consults KYC, but KYC and subscription remain separate records/gates | server eligibility helpers | users can be in intermediate states | HIGH |
| CUR-008 | Accounting | report/accounting data is synchronized from multiple route/service paths | sync helpers and financial services | duplicate/divergent calculations are possible | MEDIUM |
| CUR-009 | Product boundary | WordPress plugin stores a separate local/free product model | plugin source/docs | plugin records are not SaaS accounting records | HIGH |
| CUR-010 | Deployment | production storage and external-provider readiness are documented but not proven by local static audit | deployment docs, `.env` shape | local confidence can exceed live confidence | HIGH |
| CUR-011 | Reachability | static pages/legacy/preview surfaces exist without complete browser reachability proof | HTML inventory | “unreachable” classification cannot be safely inferred | HIGH |
| CUR-012 | Mobile parity | mobile exposes summaries/forms/actions different from web dashboard | `mobile/app.js` | validation and lifecycle display may differ | HIGH |

This is an observation register only. It intentionally contains no target architecture or remediation recommendation.

