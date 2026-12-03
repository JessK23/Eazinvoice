# 06 — Web action contracts

| Action | Target API/domain | Success/end state | Forbidden side effect |
|---|---|---|---|
| Create customer | `POST /customers` → Sales | persisted customer → detail/list → END | invoice/vendor creation |
| Create vendor | `POST /vendors` → Purchases | persisted vendor → detail/list → END | invoice/PO unless explicitly chosen afterward |
| Save invoice draft | `POST /invoices` → Sales | draft detail/list → END | finalization/posting |
| Finalize invoice | `POST /invoices/:id/finalize` | authoritative invoice state/number → detail → END | duplicate finalization |
| Preview/PDF/print | GET representation routes | representation/download → END | finalize, issue, number allocation |
| Issue PO/WO | issue route → Purchases | issued detail → END | invoice transition |
| Record payment | payment route → Financial authority | payment result/detail → END | duplicate event on retry |
| Upload/submit KYC | registry/company + explicit submit state | pending/review state → END | approval/entitlement activation |
| Approve/reject KYC | admin review route | verified/rejected → review surface → END | payment verification |

Current trigger/result details remain in Phase 3A and must be runtime-tested before Phase 3B.5.

