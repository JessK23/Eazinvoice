# 03 — Persistence authority map

| Entity family | Current write | Current read | Postgres role | Store role | Risk | Target |
|---|---|---|---|---|---|---|
| Users/auth | runtime plus auth provider/normalized rows | runtime/API, optional Postgres | mirror/normalized | active compatibility | medium | PostgreSQL identity projection with auth provider boundary |
| Businesses/profile | runtime API methods + normalized tables | config-dependent | mirror/normalized | active | high | PostgreSQL business authority |
| Customers/vendors | runtime store methods + core tables | config-dependent | mirror/normalized | active | high | PostgreSQL authority |
| Invoices/PO/payments | runtime lifecycle + sync rows | config-dependent reports/core | normalized/report mirror | lifecycle authority | critical | PostgreSQL financial authority after proof |
| Subscriptions/entitlements | runtime writes + entitlement mirror | runtime or Postgres flag | verification/read mirror | active gate | critical | Postgres entitlement projection with controlled write authority |
| Accounting/events | services + normalized journal/event tables | reporting/accounting paths | normalized authority candidate | legacy/runtime source | critical | PostgreSQL accounting authority |
| Documents | registry record + binary adapter | registry/service | registry authority | legacy metadata only | critical | registry + configured storage |

Recommendation: normalize production toward PostgreSQL as authoritative persistence, while retaining runtime-store compatibility until row parity, write/read cutover, rollback, and deployed schema verification pass. Do not begin broad UI restructuring until EAZ-001/002/006 are resolved enough to make read/write results deterministic.

