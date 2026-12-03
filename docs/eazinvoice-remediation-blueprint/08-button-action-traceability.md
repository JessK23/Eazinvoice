# 08 — Button/action traceability

| Action | Current trace | Target end state | ID |
|---|---|---|---|
| Add Customer/Save | mobile `handleForm` → `createCustomer`; web dashboard/access handlers → `/customers` | Customer detail/list → END | 013 |
| Add Vendor/Save | mobile `handleForm` → `createVendor`; web → `/vendors` | Vendor detail/list → END | 014 |
| Save invoice | client/controller → `POST /invoices` | Invoice draft → END | 015 |
| Finalize invoice | `handleAction`/dashboard → finalize route | Finalized detail → END | 015/035 |
| Preview/print/PDF | dashboard/invoice GET routes | representation/retrieval → END | 035 |
| Issue PO/WO | mobile action/dashboard → issue route | issued detail → END | 016 |
| Record payment/refund/credit | shared client routes/services | transaction result → END | 020/036 |
| KYC upload/submit | upload route + company save | pending state → END | 003/004 |
| KYC approve/reject | admin PATCH review | verified/rejected → END | 004 |
| AI command | `/ai/command` or `/ai-agent/command` | explanation or draft → END; explicit lifecycle afterward | 026 |

Static code confirms routes and handlers, but not every dynamically generated navigation result. Runtime request capture is required for 013/014/035/037/039.

