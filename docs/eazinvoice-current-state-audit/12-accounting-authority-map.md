# 12 — Accounting and data authority map

| Domain | Current apparent authority | Evidence / caveat |
|---|---|---|
| Document IDs/numbers | API/service lifecycle methods | finalize/issue route code; runtime required for all types |
| Invoice/PO/report rows | runtime store plus optional Postgres sync | `syncInvoiceReportRows`, `syncPurchaseOrderReportRows` |
| Financial events | financial service + migration 013 | event ledger route/table |
| Ledger/journals/books | accounting service and normalized tables | migrations 008/009/013 |
| GST/TDS | compliance/India service and report endpoints | source and report routes |
| AR/AP | reporting service over records/events/payables | runtime/config dependent |
| Bank reconciliation | bank reconciliation service/routes | matching and summaries |
| Periods/opening/year-end | period/year-end services and tables | API routes |
| Entitlements | runtime plan/subscription checks; optional Postgres mirror/read bridge | transition docs and server helpers |
| Documents | registry + selected storage adapter | DocumentService |

Web/mobile mostly render API responses for summaries, but mobile performs presentation calculations (formatting, status/metric aggregation) and may contain local form validation. Any duplicate financial calculation that could diverge requires browser/device/runtime comparison; static source alone is not proof of numerical authority.

