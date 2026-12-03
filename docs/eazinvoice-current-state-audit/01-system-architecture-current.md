# 01 — Current system architecture

```mermaid
flowchart TD
  U[User / admin]
  U --> W[Web HTML + dashboard controllers]
  U --> M[Capacitor Android / mobile app.js]
  W --> C[apps/api/src/client.js or fetch]
  M --> C
  C --> S[apps/api/src/server.js HTTP route coordinator]
  S --> A[auth/session/workspace/permission gates]
  S --> E[plans + entitlement + KYC eligibility]
  S --> D[domain services]
  D --> R[demo/model/store runtime state]
  D --> P[persistence adapter]
  P --> J[(PostgreSQL optional/normalized mirrors)]
  D --> F[accounting, reporting, compliance, banking, AI]
  S --> DS[DocumentService]
  DS --> DR[(eazinvoice_documents registry)]
  DS --> LS[local filesystem / Render persistent disk]
  DS --> AZ[Azure Blob adapter, selectable]
  S --> WP[WordPress plugin boundary]
```

**CODE:** `server.js` constructs the API, document storage and document service; route blocks begin around lines 2549 onward. Domain modules include `accounting-service.js`, `financial-service.js`, `financial-reporting-service.js`, `compliance-engine.js`, `bank-reconciliation-service.js`, `year-end-close-service.js`, `ai-agent.js`, and `ai-assistant.js`.

**DB:** migrations 001–024 progressively add state snapshots, core records, businesses, vendors, reports, financial events, journals, payables, tax/compliance, periods, RLS and the document registry.

**RUNTIME REQUIRED:** actual selected Postgres source, storage provider, OAuth/email credentials, and deployed route behavior depend on environment/configuration and cannot be established from source alone.

