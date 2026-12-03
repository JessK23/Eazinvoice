# 02 — Authority normalization map

| Authority | Current state | Preservation classification | Target / remediation |
|---|---|---|---|
| Tenant/membership | API workspace access + progressive DB/RLS | PRESERVE AS-IS, runtime verify | keep server and DB isolation; EAZ-001/028 |
| Entitlements | `plans.js` + runtime subscription, optional Postgres mirror | PRESERVE WITH INTERFACE ADAPTATION | one server gate/read contract; EAZ-027 |
| KYC | company fields + registry references + admin review | PRESERVE BUT CONSOLIDATE CALLERS | registry/status state authority; EAZ-003/004 |
| Invoice/PO lifecycle | server routes/services | PRESERVE AS-IS | UI only rewired; EAZ-015/016 |
| Accounting/events | financial/accounting services + tables | PRESERVE AS-IS, runtime verify | no new UI-side posting; EAZ-006/036 |
| Documents | DocumentService + registry + adapter | PRESERVE AS-IS | add consumers through service; EAZ-024/025 |
| Reports | multiple sources/surfaces | REQUIRES AUTHORITY NORMALIZATION | select one read authority before consolidation; EAZ-005/006 |
| Persistence | runtime store and Postgres both active by configuration | REQUIRES AUTHORITY NORMALIZATION | PostgreSQL target; compatibility bridge temporarily; EAZ-001/002 |

