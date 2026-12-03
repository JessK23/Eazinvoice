# Batch A2 Application Compatibility Register

| Concern | Source evidence | Status |
|---|---|---|
| Historical persistence | `apps/api/src/postgres-persistence-adapter.js`, `apps/api/src/postgres-accounting.js` | source review required before activation |
| Vendor bills and credits | migrations 015/016 | historical schema confirmed; application write mapping pending |
| Refund/reversal persistence | migration 017 and PostgreSQL accounting modules | source mapping pending |
| Vendor-payment persistence | no authoritative `eazinvoice_vendor_payments` table found | unresolved blocker; no table invented |
| Idempotency/ON CONFLICT | historical indexes in migrations 015–017 | exact application targets pending |
| Provider identity | `provider_reference` columns in migration 017 | provider-wide uniqueness deferred |
| Candidate-only models | company payment-allocation and financial-mutator candidates | Checkpoint 2; not historical |
| Company-scoped lookups | PostgreSQL persistence and RLS contracts | live/application compatibility required |
