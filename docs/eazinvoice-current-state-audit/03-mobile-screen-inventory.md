# 03 — Mobile screen/surface inventory

`apps/mobile/index.html` and `apps/mobile/app.js` form a single rendered Capacitor shell. Route renderers are selected near `app.js:1976`.

| ID | Route | Renderer / functions | Observed contents | Status |
|---|---|---|---|---|
| MOB-01 | auth | `renderLogin`, OTP/Google handlers | sign in, sign up, reset password, Google | ACTIVE; CODE/TEST |
| MOB-02 | home | `renderHome` | financial cards, attention, latest invoices/PO-WO, profile prompt | ACTIVE; CODE |
| MOB-03 | sales | `renderSales` | invoice draft form, items, payments/credits/refunds | ACTIVE/PARTIAL; CODE |
| MOB-04 | purchases | `renderPurchases` | PO and WO draft forms, vendor bills/recovery | ACTIVE/PARTIAL; CODE |
| MOB-05 | money | `renderMoney` | payments, bank/cash and reconciliation review | ACTIVE/PARTIAL; CODE |
| MOB-06 | reports | `renderReports` | GST/TDS, AR/AP, P&L, balance sheet, trial balance, periods | ACTIVE; CODE |
| MOB-07 | more | `renderMore` | compliance, year-end preview, navigation to reports/accounting/AI | ACTIVE; CODE |
| MOB-08 | account | `renderAccount` | account/business profile, KYC, subscription, team/API keys | ACTIVE; CODE/TEST |
| MOB-09 | account-settings | `renderAccountSettings` | business settings, email/gateway/API settings | ACTIVE; CODE |
| MOB-10 | agent | `renderAgent` | AI-agent command interface | ACTIVE/plan-gated; CODE |

Bottom navigation and delegated `data-route`/`data-action` handlers are in `app.js`. Mobile uses the shared SaaS API, not WordPress plugin storage. Device/deep-link and native browser behavior are runtime-required.

