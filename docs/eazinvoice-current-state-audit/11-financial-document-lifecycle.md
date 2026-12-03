# 11 — Financial-document lifecycle

| Type | Exists/persisted | Draft/final/issue | Number/edit/delete | Posting/report/PDF/share |
|---|---|---|---|---|
| Invoice | yes, runtime + normalized table | draft → finalize | server finalize; draft update/delete; final archive/restore path | financial sync, PDF, email/WhatsApp, payments; CODE |
| Purchase order | yes | draft → issue | update/delete draft; issue endpoint | PDF/email/payment-related paths; CODE |
| Work order | represented in shared PO/WO flow | draft → issue-style flow | parity not independently proven | runtime verification required |
| Vendor bill | yes, payable tables/routes | persisted bill + payments | update path; lifecycle restrictions require runtime check | AP/accounting/reporting |
| Payment/receipt | yes | recorded/reversed/refunded variants | append/reversal semantics in services | financial events/accounting/report sync |
| Credit note | yes | persisted and linked | update rules in route/service | reversal/credit posting path |
| Vendor credit | yes | persisted | update rules in route/service | AP reversal/credit path |
| Customer/vendor refund | yes | persisted | route/service | refund/reversal path |
| Quotation | no dedicated route identified in server route inventory | unknown | runtime required | runtime required |
| Expense | no dedicated route identified in server route inventory | unknown/possibly represented in records | runtime required | runtime required |

Print/PDF endpoints are separate from finalize/issue endpoints in source; the repository documentation states presentation-only PDF behavior. Confirm with request capture because generated/archived artifact storage and deployed behavior are configuration-sensitive.

