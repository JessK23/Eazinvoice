# 08 — Subscription and tier matrix

Source of executable catalog: `apps/api/src/plans.js`.

| Plan | Encoded price | Companies | Customers | Invoices/month | Items/invoice | Templates | AI/month | Distinct features |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Free | INR 0 | 1 | 100 | 25 | 25 | 1 | 0 | basic invoices/GST/PDF/manual payments/basic reports/WordPress free |
| Standard | INR 199/month, INR 2,388 yearly | 1 | 500 | 300 | 100 | 3 | 0 | email/WhatsApp, Razorpay links, recurring, WordPress paid |
| Pro | INR 499/month, INR 5,988 yearly | 5 | 2,500 | 1,500 | 250 | 10 | 300 | AI, advanced reports, multi-business |
| Business | INR 999/month, INR 11,988 yearly | unlimited sentinel `999999` | unlimited | unlimited | 500 | 25 | unlimited | team, API, approvals, SMTP/gateway/compliance workspace |

Feature minimums: Standard for WhatsApp/email/Razorpay/recurring; Pro for AI/advanced reports/multi-business; Business for team/API/approvals. Free includes basic invoice/GST/PDF/manual payment. **CODE.** Documentation may describe launch/readiness states; conflicting historical limits must not override `plans.js` without runtime/config proof.

KYC is checked in paid checkout eligibility (`server.js`), while plan feature gates are separate. Entitlement reads can use Postgres only when configured; write paths retain runtime-store behavior during the documented transition. **CODE/DOC; runtime required.**

