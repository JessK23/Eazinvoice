# 04 — Feature inventory

| ID | Feature/domain | Platforms | Backend authority/persistence | Current status |
|---|---|---|---|---|
| F-01 | Identity/authentication | Web/mobile | `server.js`, session store/runtime, optional Supabase OAuth | ACTIVE; CODE/TEST |
| F-02 | Businesses/workspaces/switching | Web/mobile | API workspace access; business/profile tables plus runtime | ACTIVE; CODE/DB |
| F-03 | Account/business profile | Web/mobile | `/me`, `/companies`, profile persistence | ACTIVE |
| F-04 | Customers/vendors | Web/mobile | CRUD routes and store/Postgres mirrors | ACTIVE |
| F-05 | Invoices | Web/mobile | create/update/finalize/archive/restore/payment/email/PDF routes | ACTIVE |
| F-06 | Quotations | Web references/document UI not clearly represented as dedicated server route | PARTIAL/UNKNOWN; runtime required |
| F-07 | Purchase/work orders | Web/mobile | PO routes; WO represented in shared PO-style flows | ACTIVE/PARTIAL |
| F-08 | Vendor bills/payables | Web/mobile/API | vendor-bill services/tables | ACTIVE |
| F-09 | Payments/receipts/credits/refunds/reversals | Web/mobile/API | financial service, events, payment routes | ACTIVE |
| F-10 | Banking/cash/reconciliation | Web/mobile/API | bank/reconciliation service/routes | ACTIVE/PARTIAL |
| F-11 | Accounting books/journals/ledger | Web/mobile/API | accounting service and migrations 008/009/013 | ACTIVE/PARTIAL by config |
| F-12 | Reports | Web/mobile/API | reporting service, reports endpoints, report table/mirrors | ACTIVE |
| F-13 | GST/TDS/compliance | Web/mobile/API | India compliance/compliance engine | ACTIVE/PREPARED FOR REVIEW |
| F-14 | Periods/opening balances/year-end | Web/mobile/API | period/year-end services and migrations | ACTIVE/PARTIAL (mobile preview) |
| F-15 | KYC submission/review | Web/mobile/admin | server KYC normalization, document registry | ACTIVE; CODE/TEST |
| F-16 | Subscriptions/Razorpay | Web/mobile/API/admin | plans, subscriptions, webhook, entitlement sync | ACTIVE; runtime payment proof required |
| F-17 | Document storage | API/web/mobile indirectly | DocumentService + registry + local/Azure adapter | ACTIVE/PARTIAL migration |
| F-18 | Team/permissions/approvals/API keys | Web/mobile/API | workspace tables and routes | ACTIVE/business gated |
| F-19 | AI assistant/agent | Web/mobile/API | `ai-agent`, `ai-assistant`, usage routes | ACTIVE/pro gated; provider runtime required |
| F-20 | Email/WhatsApp/share/print/PDF | Web/mobile/API | SMTP/PDF/archive/document routes | ACTIVE/entitlement gated |
| F-21 | WordPress plugin | WordPress | local plugin records plus connected SaaS boundary | SEPARATE PRODUCT LINE; CODE/DOC |

