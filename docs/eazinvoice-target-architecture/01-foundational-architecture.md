# 01 — Foundational architecture

```mermaid
flowchart TD
  A[Account identity] --> B[Business context]
  B --> W[Workspace]
  W --> UI[Web / Mobile / Eazy]
  UI --> API[Shared domain/API authority]
  API --> G[Auth, membership, role, entitlement, lifecycle gates]
  API --> D[Sales, Purchases, Banking, Accounting, Compliance, Reports]
  API --> P[(Runtime/Postgres persistence during transition)]
  API --> DS[Central DocumentService]
  DS --> R[(Document registry)]
  DS --> S[Configured binary storage]
```

Target invariants: Account, Business and Workspace are separate concepts; each capability has one owning domain; all clients invoke the same business operation; read-only views do not mutate records; draft-to-authoritative transitions are explicit; backend checks remain authoritative. This is a blueprint, not a claim that current implementation already satisfies every invariant.

