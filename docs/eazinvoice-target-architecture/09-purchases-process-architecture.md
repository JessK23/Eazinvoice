# 09 — Purchases process architecture

```mermaid
flowchart LR
  V[Vendor] -->|explicit| PO[PO draft]
  V -->|explicit| WO[WO draft]
  V -->|explicit| B[Vendor bill]
  V -->|explicit| E[Direct expense]
  PO -->|explicit| B
  WO -->|explicit| B
  B -->|explicit| PM[Payment made/AP event]
  V --> VC[Vendor credit]
  VC -->|explicit apply| B
  E --> BA[Bank/cash/accounting consequence]
```

PO/WO/vendor bills/vendor credits/payments are present below the UI. Direct expense is a target-owned process; a dedicated current API/surface was not clearly located in Phase 3A, so it is currently “not clearly found,” not automatically “missing.”

