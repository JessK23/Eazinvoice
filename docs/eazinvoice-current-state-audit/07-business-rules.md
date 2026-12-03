# 07 — Implemented business rules

| Rule | Observed enforcement | Source |
|---|---|---|
| Auth required for protected API | server token/session extraction and auth checks | CODE `server.js` |
| Business/workspace scope | `resolveRecordsWorkspaceAccess` and business IDs on records | CODE/DB |
| Role/permission gates | role/permission helpers, team/API/admin routes | CODE/TEST |
| Plan feature gates and usage limits | `plans.js`, `requireFeature`, `resolveWriteEntitlement` | CODE/TEST |
| Draft versus finalized/issued lifecycle | dedicated finalize/issue endpoints and service methods | CODE/TEST |
| Final invoice number server allocation | finalize path, documented in lifecycle docs | CODE/DOC |
| Finalized invoice ordinary deletion restriction/archive | delete/archive/restore route logic | CODE/TEST/DOC |
| Financial writes synchronize reports/events | route-local sync helpers and financial services | CODE |
| KYC status derived/normalized from company fields | `kycLifecycleStatus`, save/review paths | CODE/TEST |
| Paid eligibility requires KYC state separately | `evaluatePaidSubscriptionKycEligibility` | CODE |
| Document access requires business access and checksum/provider checks | `DocumentService` | CODE/TEST |
| Accounting period/year-end gates | period/year-end services/routes | CODE/DB |
| Tenant isolation at Postgres layer when enabled | migration 022 RLS policies | DB/DOC; runtime required |
| Compliance is prepared/reviewed, not government-filed by mobile | mobile UI text and compliance routes | CODE/DOC |

Enforcement is mixed: UI hides/disables some actions, but important writes and entitlements are checked server-side. The exact active authority is configuration-sensitive where Postgres mirrors are optional. No rule should be treated as a target design decision.

