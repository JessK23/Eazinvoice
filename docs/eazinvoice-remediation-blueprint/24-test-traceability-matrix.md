# 24 — Test traceability matrix

| Package area | Reuse/extend | New required coverage |
|---|---|---|
| Persistence authority | Postgres verification scripts/tests | API/Postgres cutover, rollback, restart |
| KYC | existing KYC/admin/document tests | dual-read/reconciliation and Web/Mobile parity |
| Reports | existing report/API tests | source-consistency and read-only drilldown |
| Customer/vendor flows | web routing/API/mobile tests | explicit end-state and no cross-handoff |
| Lifecycle/PDF | document/mobile/API tests | preview/print nonmutation and idempotency |
| Expense/Quotation | no dedicated coverage found | unit/API/Postgres/Web/Mobile/document/accounting |
| Banking | bank/API tests if present | explicit match mutation and reconciliation |
| Eazy | AI usage/agent tests | same domain contract and lifecycle safety |

Every package in the master matrix carries focused unit/API/Web/Mobile/Postgres/document/accounting/security/entitlement/KYC/runtime requirements as applicable.

