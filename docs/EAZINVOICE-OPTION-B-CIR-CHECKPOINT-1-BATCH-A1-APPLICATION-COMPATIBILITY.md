# Batch A1 application compatibility register

Source-only review; no operational application SQL was changed.

| Area | Source evidence | Classification | Activation requirement |
|---|---|---|---|
| Invoice numbering | `apps/api/src/postgres-invoice-repository.js:86-89` | **incompatible/unresolved**: lookup uses `company_id = $1` but the value supplied is `scoped.businessId`; insert relies on the future company-scoped uniqueness | Correct the runtime identity binding and verify the unique target before activation |
| Payment idempotency | `apps/api/src/postgres-payment-repository.js:39-41` | **incompatible** with a company-only replacement: `ON CONFLICT (business_id, idempotency_key)` and replay lookup remain business-scoped | Update only under a separately approved application compatibility change |
| Payment allocation idempotency | `apps/api/src/postgres-payment-repository.js:77-87`; `apps/api/src/postgres-payment-allocation-repository.js:12-16` | **incompatible**: reads and inserts use `business_id`; no company-scoped conflict target is present | Require company-scoped authorization and lookup before activation |
| Purchase-order numbering | `apps/api/src/postgres-core-sync.js:313-322` | **unresolved**: write path carries both identities, but no verified conflict target is shown | Verify application write/lookup contract against `company_id,po_number` |
| Customer/vendor codes | `apps/api/src/postgres-core-sync.js:181-188` | **unresolved**: writes carry company identity; no source-backed conflict target was found | Add/verify company-scoped lookup behavior before activation |
| Provider-wide identities | `apps/api/src/kyc-persistence-service.js:131-147` | **compatible with retention**: provider/external-event identity is not part of Batch A1 replacement | Preserve provider-wide uniqueness |

No operational source was modified. These findings are explicit activation blockers where classified incompatible or unresolved.
