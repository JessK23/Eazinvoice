# 00 — Executive summary

## Baseline

| Item | Observed value |
|---|---|
| Branch | `main` |
| HEAD / origin/main | `b0a550623ecfc022031a07082d65c62ad9f107ec` / same |
| Main runtime | Node HTTP server, `apps/api/src/server.js` |
| Clients | Static web pages; single-page Capacitor/mobile shell |
| Persistence | Runtime store plus optional PostgreSQL mirrors/normalized tables |
| Binary storage | `DocumentStorage` abstraction; local filesystem production path documented; Azure adapter present |
| Product tiers | `free`, `standard`, `pro`, `business` in `apps/api/src/plans.js` |

## What exists

The repository contains a broad invoicing and business-workspace product: authentication (password, OTP, Google), business profiles and switching, customers/vendors, invoices, purchase/work orders, payments, credits/refunds, reports, accounting books and journals, financial periods/year-end, GST/TDS/compliance, bank accounts/reconciliation, team/approvals/API keys, KYC review, subscriptions/Razorpay, email/WhatsApp actions, AI commands, recurring jobs, admin operations, a WordPress plugin line, and Android packaging.

**CODE/DB:** The API exposes all of those domains, while the normalized schema is incremental: legacy `records`/state documents coexist with business-specific tables and later accounting/document-registry tables. **DOC:** repository transition documents explicitly describe staged migration and fallback behavior.

## Important current-state characteristics

- `server.js` is the route coordinator and applies authentication, workspace access, plan limits/features, KYC eligibility and service calls.
- `apps/api/src/demo.js`, `store.js`, `model.js`, `persistence.js`, and Postgres adapters form a layered runtime/normalized persistence arrangement rather than a single storage authority.
- Web has separate HTML entry surfaces plus a large dashboard controller. Mobile uses `apps/mobile/app.js` to render route views (`home`, `sales`, `purchases`, `money`, `reports`, `more`, `account`, `account-settings`, `agent`).
- Core invoice/PO lifecycle writes are exposed server-side; mobile calls the same API client for the main document actions. Static parity is not complete.
- KYC has both current registry-backed document references and legacy metadata fields. Verification is an admin action; paid-subscription eligibility checks KYC separately from subscription state.
- Financial posting, reporting and lifecycle behavior are implemented in several services and mirrored persistence paths. The authoritative path can vary by configuration and endpoint, so runtime configuration verification remains necessary.

## High-confidence anomalies/conflicts

See [19 — conflict register](./19-current-conflict-register.md). High-confidence examples are: runtime-store/Postgres duality; legacy and registry KYC representations; many web/mobile surfaces over a single route coordinator; separate WordPress local-product persistence; and documentation that describes deployment/configuration states not provable from source alone.

## Audit verdict

**COMPLETE for static repository discovery; RUNTIME VERIFICATION REQUIRED for deployed configuration, live Postgres schema, OAuth/email/Razorpay integrations, browser routing, and device behavior.**

