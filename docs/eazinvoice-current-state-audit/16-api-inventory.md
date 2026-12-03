# 16 — API endpoint inventory

The HTTP route coordinator is `apps/api/src/server.js`; route blocks are grouped below. Authentication/business scope and service calls are applied inside each block and shared helpers.

| Group | Methods/paths |
|---|---|
| Health/static | `GET /`, `/health`, `/readyz`, static assets, `/profile/requirements` |
| Auth | `POST /auth/email-otp/request`, `/auth/signup`, `/auth/login`, `/auth/password-reset`, `/auth/google`, `/auth/admin`; `GET /auth/google/start`, `/auth/google/callback`; E2E session |
| User/business | `GET/PATCH /me`; `GET/POST /companies`; `PATCH /companies/:id`; `GET/POST/PATCH/DELETE /customers`; same for `/vendors` |
| Plans/subscriptions | `GET /plan/free`, `/plans`, `/subscriptions/me`; `GET/POST /subscriptions`; `POST /subscriptions/expire`; Razorpay order/verify/webhook |
| KYC/admin | `POST /kyc/documents`; admin users/money/operations/gateway/persistence/KYC review; admin user PATCH |
| Reports/accounting | `/reports/summary`, `/reports`, `/accounting/summary`, accounts, ledgers, event-ledger, journals, books, GST summary, financial report routes |
| Sales/purchases | invoices, payments, recurring, finalize, PDF, archived PDF, archive/restore, WhatsApp, payment-link, email, PO issue/PDF/archive/email, vendor bills/payments |
| Credits/refunds | credit notes, vendor credits, payment reversals, vendor payment reversals, customer/vendor refunds |
| Periods/year-end | accounting periods, readiness/status, opening balances, financial years, year-end close/readiness/preview/reopen |
| Tax/compliance | business tax profile, tax registrations, rule sets, obligations, compliance dashboard/tasks/reminders |
| Bank | bank accounts, statement lines/imports, suggestions, reconciliation matches/summary |
| Workspace | business team/workspaces/audit events/notifications/settings/email test/approvals/API keys |
| AI/jobs | AI usage/command/agent; recurring and business-notification run/status routes |
| Integration | `/wordpress/connection`, `/uploads` |

This grouped inventory omits repetitive parameterized variants from the table but all were enumerated from route conditions. For each endpoint’s exact JSON schema, caller and response shape, use source at the cited route block plus `apps/api/src/client.js`, `apps/web/*`, and `apps/mobile/app.js`. **RUNTIME REQUIRED** for deployed auth/permission status codes and payloads.

