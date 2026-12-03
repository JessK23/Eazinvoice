# 20 — Current-state master flowchart

```mermaid
flowchart LR
  User --> Web[Web pages/dashboard]
  User --> Mobile[Capacitor mobile shell]
  Admin --> AdminUI[Admin console]
  Web --> API[HTTP API server]
  Mobile --> API
  AdminUI --> API
  API --> Auth[Auth/session/OAuth]
  API --> Workspace[Business membership/permissions]
  API --> Plans[Plans/subscriptions/KYC eligibility]
  API --> Sales[Invoices/payments/credits/refunds]
  API --> Purchases[PO/WO/vendor bills]
  API --> Accounting[Ledger/journals/periods/year-end]
  API --> Reports[Reports/GST/TDS/compliance/bank]
  API --> AI[AI commands/usage]
  API --> Docs[DocumentService]
  API --> Runtime[(Runtime store/state documents)]
  API --> PG[(PostgreSQL normalized tables/mirrors)]
  Docs --> Registry[(Document registry)]
  Docs --> Disk[Local persistent disk]
  Docs --> Azure[Azure Blob adapter]
  AdminUI --> KYC[KYC review]
  KYC --> Registry
  Plans --> PG
  Sales --> Accounting
  Purchases --> Accounting
  Accounting --> Reports
```

This diagram is descriptive of repository code and migrations. It does not assert that every deployment enables every edge; environment flags and live integrations require runtime verification.

