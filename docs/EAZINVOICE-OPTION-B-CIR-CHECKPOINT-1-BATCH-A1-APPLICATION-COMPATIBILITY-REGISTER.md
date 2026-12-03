# Batch A1 Application Compatibility Register

| Area | Evidence | Offline status | Live/application gate |
|---|---|---|---|
| Company and business identity | `apps/api/src`, migrations 003/012, candidate ownership units | Partial | Verify all writes populate both identities |
| Invoice/customer writes | API persistence modules and Unit 04 audits | Partial | Same-company and nullable-customer tests |
| Payments and allocations | `database/migrations/038_payment_allocations.sql`, Unit 03/04 | Partial | Cross-company and reversal enforcement |
| Runtime roles/RLS | migrations 022/023/032 and candidate RLS units | Deferred | Effective-role and FORCE RLS verification |
| Historical uniqueness | Unit 05 | Prepared | Exact catalog dependency and data audit |

No application code or operational SQL was modified by this correction.
