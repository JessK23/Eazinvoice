# 26 — Implementation dependency graph

```mermaid
flowchart TD
  A[3C-AUTH-01 Persistence authority] --> B[3C-AUTH-02 KYC authority]
  A --> C[3C-AUTH-03 Reporting authority]
  A --> D[3C-BASE-03 Shared action contracts]
  B --> E[3D-WEB-02 Business/KYC separation]
  C --> F[3D-WEB-03 Command Center/Reports]
  D --> G[3D-FLOW-01 Customer]
  D --> H[3D-FLOW-02 Vendor]
  D --> I[3D-LIFE-01 Lifecycle/PDF]
  E --> J[3D-WEB-01 Navigation]
  F --> J
  G --> K[3E-PUR-01 Vendor Bills]
  H --> K
  K --> L[3E-PUR-02 Expense]
  D --> M[3E-SALES-01 Quotation]
  I --> N[3F-MOB-01 Mobile parity]
  L --> N
  M --> N
  N --> O[3F-EAZY-01 Eazy parity]
  O --> P[3G Runtime acceptance/retirement]
```

Authority normalization must precede broad UI changes because clients currently depend on configuration-sensitive reads and mirrored reports. Safe parallel work: static page inventories, contract/test design, and latent capability search can proceed while authority evidence is collected. Expense/Quotation implementation must follow authority and shared-contract decisions. Mobile/Eazy parity follows stable contracts, not necessarily all Web visual restructuring.

