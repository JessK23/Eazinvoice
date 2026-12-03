# 08 — Sales process architecture

```mermaid
flowchart LR
  C[Customer] -->|explicit| Q[Quotation draft]
  Q -->|explicit convert| I[Invoice draft]
  C -->|explicit| I
  I -->|explicit finalize| F[Final invoice/AR event]
  F -->|explicit| P[Customer payment]
  F -->|explicit| CN[Credit note]
  CN -->|explicit| RF[Refund]
  F --> R[Reports/compliance derived data]
```

Create, finalize, payment, credit and refund are separate contracts. The repository has strong invoice/payment/credit/refund routes; quotation capability is not clearly found as a dedicated route and must not be invented or assumed complete.

