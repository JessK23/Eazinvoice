# 16 — DocumentService consumer map

| Consumer | Current/target relationship | Package |
|---|---|---|
| KYC | current registry-backed upload/retrieval; legacy metadata compatibility | 3C-AUTH-02 |
| Invoice PDF/archive | current service/archive paths; lifecycle separation required | 3D-LIFE-01 |
| PO/WO PDF | current route/service paths | 3D-LIFE-01 |
| Bill attachments | target consumer of existing service | 3E-DOC-01 |
| Expense receipts | target consumer of existing service | 3E-DOC-01 |
| Quotation representation | target consumer if quotation built | 3E-SALES-01 |

All consumers use registry identity → storage adapter → integrity/access checks. Render local disk remains deployment configuration; Azure remains replaceable adapter. EAZ-024/025.

