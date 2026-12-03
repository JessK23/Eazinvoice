# 17 — Cross-process handoff matrix

| From | Explicit action | To | Type |
|---|---|---|---|
| Customer | Create quotation/invoice | draft | A |
| Quotation | Convert | invoice draft | A; current capability unclear |
| Invoice | Record payment/create credit | payment/credit | A |
| Credit | Refund | refund | A |
| Vendor | Create PO/WO/bill/expense | respective draft | A |
| PO/WO | Create bill | bill draft | A |
| Bill | Record payment | AP/payment | A |
| Vendor credit | Apply | bill adjustment | A |
| Bank transaction | Create expense/match | expense/reconciliation | A |
| Invoice finalize | AR/accounting event | financial event | B |
| Bill post | AP/accounting event | financial event | B |
| Direct expense save/post | accounting | financial event | B |
| Accounting/transactions | derive reports/GST/TDS | reporting/compliance | C |

Any current UI handoff that crosses these boundaries without explicit action is a conflict for later traceability, not an implementation change in 3B.

