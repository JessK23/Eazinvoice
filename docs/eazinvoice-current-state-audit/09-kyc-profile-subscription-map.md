# 09 — KYC, profile and subscription separation

| Concept | Current representation | Observed relationship |
|---|---|---|
| Core user profile | user record; `/me` PATCH | identity/contact fields |
| Business profile | company/business records; `/companies` | document identity/readiness and workspace scope |
| Document readiness | profile requirements endpoint and profile helpers | distinct from verification |
| KYC data | company fields: country/entity/tax IDs/document refs/status | legacy fields remain alongside registry refs |
| KYC submission | `/kyc/documents` plus company save paths | produces registry documents and pending state |
| KYC verification | admin review GET/PATCH | approve/reject changes review/KYC status |
| Subscription | subscription records, Razorpay order/verify/webhook | active plan and expiry |
| Paid entitlement | plan feature/limit resolution and entitlement mirror | separate from KYC but checkout eligibility consults KYC |

The code explicitly distinguishes submitted/verified KYC from active paid subscription. However, the same company/profile payload carries readiness, KYC and legacy document fields, and UI summaries display them together. This is an observed coupling, not a prescribed architecture. **CODE/TEST.**

**RUNTIME REQUIRED:** confirm whether deployed profile prompts, KYC uploads, and payment checkout present any additional coupling under active environment flags.

