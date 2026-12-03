# 22 — Capability reuse map

| Target capability | Backend/API | Persistence/accounting | Current surface | Classification / future direction |
|---|---|---|---|---|
| Customers | exists | exists | Web + Mobile | exists; re-own under Sales |
| Vendors | exists | exists | Web + Mobile | exists; re-own under Purchases |
| Invoices | exists | exists | Web + Mobile | exists; preserve lifecycle |
| Quotations | not clearly found | not clearly found | unclear | search generic/legacy; do not declare missing yet |
| PO/WO | exists | exists/partial | Web + Mobile | exists; preserve distinct lifecycle |
| Vendor bills | exists | exists | API/mobile/web partial | backend exists; dedicated surface exposure needed |
| Expenses | not clearly dedicated | financial primitives exist | unclear | likely reuse primitives; verify before BUILD |
| Payments/credits/refunds | exists | financial events/accounting | Web + Mobile/API | exists; unify contracts |
| Banking/reconciliation | exists | bank/reconciliation | Web + Mobile partial | exists; expose under Banking |
| GST/TDS | exists | compliance/reporting | Web + Mobile | exists; derived/review owner |
| Accounting | exists | journals/ledger/periods/year-end | Web + Mobile | exists; preserve authority |
| Reports | exists | report service/table/mirrors | Web + Mobile/API | exists but duplicated surfaces/authority risk |
| KYC | exists | registry + company state | Web + Mobile/Admin | exists; separate states clearly |
| Subscription/entitlement | exists | runtime + Postgres mirror | Web + Mobile/API | exists; preserve gates |
| Documents | exists | registry + local/Azure | API/indirect clients | shared capability needing proper surfaces |
| Eazy | exists | usage/audit + domain drafts | Web + Mobile/API | exists; same authority contract |

Only after further evidence should a capability be marked genuinely not implemented.

