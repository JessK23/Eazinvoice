# FWB-03-FINAL — Approved contract addendum and source register
Status: PARTIAL implementation readiness; owner decisions approved. Source pin dcc2686b40bc2bc2b3266967edddeba0caf0d733. Supplements V3.0 and checkpoint 01; no operational authorization.
## Owner decisions
- FWB-OD-45: Preserve existing four plans, prices, limits and benefits.
- FWB-OD-46: Adopt expanded entitlement distribution subject to preservation of existing benefits.
- FWB-OD-47: Exact decimal financial architecture, deterministic discount allocation, explicit validation.
- FWB-OD-48: Perpetual company-specific stock movement ledger.
- FWB-OD-49: Weighted average initial default and FIFO alternative, subject to accounting validation.
- FWB-OD-50: Prevent negative stock by default; physical, reserved and available quantities distinct.
- FWB-OD-51: Granular configurable company-scoped roles and permissions.
- FWB-OD-52: Configurable maker-checker thresholds and designated approvers; no self approval.
- FWB-OD-53: Native Kotlin and Jetpack Compose subject to build/release compatibility.
- FWB-OD-54: Shared language-neutral API schemas, design tokens, error semantics and acceptance fixtures.
- FWB-OD-55: Controlled local draft preparation; no unconfirmed financial posting.
- FWB-OD-56: Preserve original approved visual references, official branding, homepage and six themes.
## Approved incremental commercial baseline
All tiers: invoices/GST, quotations, PO/WO, customers/vendors, catalogue, basic tracking, statements, account security/help. Standard and above: GRN/service completion, matching, advanced financial transactions, inventory. Pro and above: multiple warehouses, advanced accounting/banking, forecasting, budgets, advanced reports, AI/extraction. Business: configurable approvals, external API, priority support. Additional seats per company excluding owner: 0/0/2/4. Existing prices monthly INR 0/199/499/999 and annual 0/2149/5389/10789; preserve all existing limits, WordPress, sharing, recurring and gateway benefits. New usage limits unresolved. Do not use this table to remove existing access.
## Implementation contracts
Financial: exact decimal input and output; reject invalid amounts; deterministic residual distribution so line discounts sum to document discount; explicit inclusive/exclusive tax modes; preserve original rates and provenance; no clamping of authoritative balances. Currency scale, rounding ties, shipping tax, statutory discount treatment and FX sources require validation before implementation. FIN-01–32 control. Inventory: stock ledger immutable confirmed movements, location balances, reservations, availability, no negative stock by default; weighted average default and FIFO alternative conditional on accounting validation; receipt accrual, COGS timing, landed costs, returns and matching tolerances unresolved. No duplicate stock or financial recognition. Roles: owner, company admin, accountant, sales, purchase, inventory, finance, approver, auditor/viewer, custom. Separate prepare/submit/approve/execute/reverse/read permissions; explicit company membership and entitlement; no self approval. Threshold values configurable, no invented default. Offline drafts only, scoped to user/company, revalidate on reconnect; no offline posting or false success. Android isolated apps/android-next, Kotlin/Compose, compatibility gate for existing com.eazinvoice.app signing and upgrade. Web React/TS existing prototype; shared schema and tokens; no production endpoint in fixtures. Preserve six approved themes and V2 primary references; asset-level verification outstanding.
## Source route extraction
Mechanical extraction from server.js at pinned commit, not exhaustive dispatch analysis, handler verification or approved endpoint contract. 194 matching source lines. Includes nonbusiness dispatch conditions; exact regex preserved.
| Line | Source |
|---|---|
| 2960 | if ((url.pathname === "/" \|\| url.pathname === "/index.html") && (req.method === "GET" \|\| req.method === "HEAD")) { |
| 2970 | if (url.pathname === "/profile/requirements" && req.method === "GET") { |
| 3021 | if (url.pathname === "/account/activation" && req.method === "GET") { |
| 3053 | if (url.pathname === "/favicon.ico" && (req.method === "GET" \|\| req.method === "HEAD")) { |
| 3076 | if (url.pathname === "/health" && req.method === "GET") { |
| 3081 | if (url.pathname === "/readyz" && req.method === "GET") { |
| 3087 | if (url.pathname === "/webhooks/razorpay" && req.method === "POST") { |
| 3279 | if (url.pathname === "/auth/email-otp/request" && req.method === "POST") { |
| 3365 | if (url.pathname === "/auth/signup" && req.method === "POST") { |
| 3443 | if (url.pathname === "/auth/login" && req.method === "POST") { |
| 3496 | if (url.pathname === "/auth/password-reset" && req.method === "POST") { |
| 3535 | if (url.pathname === "/auth/google" && req.method === "POST") { |
| 3541 | if (url.pathname === "/auth/admin" && req.method === "POST") { |
| 3546 | if (url.pathname === "/auth/google/start" && req.method === "GET") { |
| 3579 | if (url.pathname === "/auth/google/callback" && req.method === "GET") { |
| 3720 | if (url.pathname === "/wordpress/connection" && req.method === "POST") { |
| 3730 | if (url.pathname === "/__e2e__/session" && req.method === "POST") { |
| 3744 | const publicPaymentRequestMatch = url.pathname.match(/^\/public\/payment-requests\/([^/]+)$/); |
| 3861 | if (url.pathname === "/auth/logout" && req.method === "POST") { |
| 3884 | if (url.pathname === "/me" && req.method === "GET") { |
| 3917 | if (url.pathname === "/admin/sessions/revoke" && req.method === "POST") { |
| 3966 | if (url.pathname === "/me" && req.method === "PATCH") { |
| 4004 | if (url.pathname === "/admin/money" && req.method === "GET") { |
| 4019 | if (url.pathname === "/admin/subscription-audit" && req.method === "GET") { |
| 4086 | if (url.pathname === "/admin/operations" && req.method === "GET") { |
| 4193 | if (url.pathname === "/admin/gateway" && req.method === "GET") { |
| 4202 | if (url.pathname === "/admin/persistence" && req.method === "GET") { |
| 4211 | if (url.pathname === "/admin/users" && req.method === "GET") { |
| 4223 | if (url.pathname === "/admin/kyc-review" && req.method === "GET") { |
| 4233 | if (url.pathname.startsWith("/admin/kyc-review/") && req.method === "GET") { |
| 4347 | if (url.pathname.startsWith("/admin/kyc-review/") && req.method === "PATCH") { |
| 4449 | if (url.pathname === "/kyc/documents" && req.method === "POST") { |
| 4524 | if (url.pathname === "/uploads" && req.method === "POST") { |
| 4546 | if (url.pathname.startsWith("/admin/users/") && req.method === "PATCH") { |
| 4581 | if (url.pathname === "/plan/free" && req.method === "GET") { |
| 4586 | if (url.pathname === "/plans" && req.method === "GET") { |
| 4594 | if (url.pathname === "/companies" && req.method === "GET") { |
| 4610 | if (url.pathname === "/companies" && req.method === "POST") { |
| 4675 | if (url.pathname.startsWith("/companies/") && req.method === "PATCH") { |
| 4746 | if (url.pathname === "/customers" && req.method === "GET") { |
| 4755 | if (url.pathname === "/customers" && req.method === "POST") { |
| 4771 | if (url.pathname.startsWith("/customers/") && req.method === "PATCH") { |
| 4793 | if (url.pathname.startsWith("/customers/") && req.method === "DELETE") { |
| 4809 | const customerActionMatch = url.pathname.match(/^\/customers\/([^/]+)\/(reactivate)$/); |
| 4827 | if (url.pathname === "/vendors" && req.method === "GET") { |
| 4836 | if (url.pathname === "/vendors" && req.method === "POST") { |
| 4846 | if (url.pathname.startsWith("/vendors/") && req.method === "PATCH") { |
| 4868 | if (url.pathname.startsWith("/vendors/") && req.method === "DELETE") { |
| 4884 | const vendorActionMatch = url.pathname.match(/^\/vendors\/([^/]+)\/(reactivate)$/); |
| 4902 | if (url.pathname === "/billing/razorpay/order" && req.method === "POST") { |
| 5026 | if (url.pathname === "/billing/razorpay/verify" && req.method === "POST") { |
| 5081 | if (url.pathname === "/subscriptions" && req.method === "POST") { |
| 5119 | if (url.pathname === "/subscriptions/expire" && req.method === "POST") { |
| 5136 | const subscriptionLifecycleMatch = url.pathname.match(/^\/subscriptions\/([^/]+)\/(cancel\|renew\|downgrade)$/); |
| 5234 | if (url.pathname === "/subscriptions/me" && req.method === "GET") { |
| 5239 | if (url.pathname === "/reports/summary" && req.method === "GET") { |
| 5258 | if (url.pathname === "/accounting/summary" && req.method === "GET") { |
| 5280 | if (url.pathname === "/accounting/accounts" && req.method === "GET") { |
| 5289 | if (url.pathname === "/accounting/accounts" && req.method === "POST") { |
| 5307 | if (url.pathname.startsWith("/accounting/accounts/") && url.pathname.endsWith("/ledger") && req.method === "GET") { |
| 5318 | if (url.pathname === "/accounting/event-ledger" && req.method === "GET") { |
| 5331 | if (url.pathname === "/accounting/ledger-transactions" && req.method === "GET") { |
| 5340 | if (url.pathname === "/accounting/reconciliation" && req.method === "GET") { |
| 5349 | if (url.pathname === "/accounting/journals/reverse" && req.method === "POST") { |
| 5359 | if (url.pathname === "/accounting/journals" && req.method === "GET") { |
| 5368 | if (url.pathname === "/accounting/journals" && req.method === "POST") { |
| 5386 | if (url.pathname === "/accounting/books" && req.method === "GET") { |
| 5395 | if (url.pathname === "/accounting/gst-summary" && req.method === "GET") { |
| 5439 | if (financialReportRoutes.has(url.pathname) && req.method === "GET") { |
| 5462 | if (url.pathname === "/reports" && req.method === "GET") { |
| 5474 | if (url.pathname === "/reports" && req.method === "POST") { |
| 5489 | if (url.pathname === "/vendor-bills" && req.method === "GET") { |
| 5502 | if (url.pathname === "/vendor-bills" && req.method === "POST") { |
| 5517 | if (url.pathname.startsWith("/vendor-bills/") && url.pathname.endsWith("/payments") && req.method === "POST") { |
| 5541 | if (url.pathname.startsWith("/vendor-bills/") && req.method === "GET") { |
| 5557 | if (url.pathname.startsWith("/vendor-bills/") && req.method === "PATCH") { |
| 5575 | if (url.pathname === "/expense-categories" && req.method === "GET") { |
| 5587 | if (url.pathname === "/expense-categories" && req.method === "POST") { |
| 5599 | if (url.pathname.startsWith("/expense-categories/") && req.method === "PATCH") { |
| 5614 | if (url.pathname === "/expenses" && req.method === "GET") { |
| 5625 | if (url.pathname === "/expenses" && req.method === "POST") { |
| 5637 | if (url.pathname.startsWith("/expenses/") && url.pathname.endsWith("/reverse") && req.method === "POST") { |
| 5654 | if (url.pathname.startsWith("/expenses/") && req.method === "GET") { |
| 5668 | if (url.pathname === "/credit-notes" && req.method === "GET") { |
| 5681 | if (url.pathname === "/credit-notes" && req.method === "POST") { |
| 5696 | if (url.pathname.startsWith("/credit-notes/") && req.method === "GET") { |
| 5712 | if (url.pathname.startsWith("/credit-notes/") && req.method === "PATCH") { |
| 5730 | if (url.pathname === "/vendor-credits" && req.method === "GET") { |
| 5743 | if (url.pathname === "/vendor-credits" && req.method === "POST") { |
| 5758 | if (url.pathname.startsWith("/vendor-credits/") && req.method === "GET") { |
| 5774 | if (url.pathname.startsWith("/vendor-credits/") && req.method === "PATCH") { |
| 5792 | if (url.pathname === "/payment-reversals" && req.method === "GET") { |
| 5805 | if (url.pathname === "/payment-reversals" && req.method === "POST") { |
| 5820 | if (url.pathname === "/vendor-payment-reversals" && req.method === "GET") { |
| 5833 | if (url.pathname === "/vendor-payment-reversals" && req.method === "POST") { |
| 5848 | if (url.pathname === "/customer-refunds" && req.method === "GET") { |
| 5861 | if (url.pathname === "/customer-refunds" && req.method === "POST") { |
| 5876 | if (url.pathname === "/vendor-refunds" && req.method === "GET") { |
| 5889 | if (url.pathname === "/vendor-refunds" && req.method === "POST") { |
| 5904 | if (url.pathname === "/accounting/periods" && req.method === "GET") { |
| 5918 | if (url.pathname === "/accounting/periods" && req.method === "POST") { |
| 5945 | if (url.pathname === "/accounting/periods/readiness" && req.method === "GET") { |
| 5961 | if (url.pathname === "/accounting/periods/status" && req.method === "POST") { |
| 5999 | if (url.pathname === "/accounting/opening-balances" && req.method === "GET") { |
| 6012 | if (url.pathname === "/accounting/opening-balances" && req.method === "POST") { |
| 6026 | if (url.pathname.startsWith("/accounting/opening-balances/") && req.method === "PATCH") { |
| 6041 | if (url.pathname === "/accounting/financial-years" && req.method === "GET") { |
| 6054 | if (url.pathname === "/accounting/year-end-closes" && req.method === "GET") { |
| 6067 | if (url.pathname === "/accounting/year-end-close/readiness" && req.method === "GET") { |
| 6084 | if (url.pathname === "/accounting/year-end-close/preview" && req.method === "GET") { |
| 6101 | if (url.pathname === "/accounting/year-end-close" && req.method === "POST") { |
| 6115 | if (url.pathname.startsWith("/accounting/year-end-closes/") && url.pathname.endsWith("/reopen") && req.method === "POST") { |
| 6130 | if (url.pathname === "/business/tax-profile" && req.method === "GET") { |
| 6143 | if (url.pathname === "/business/tax-profile" && req.method === "PUT") { |
| 6157 | if (url.pathname === "/tax/registrations" && req.method === "GET") { |
| 6170 | if (url.pathname === "/tax/registrations" && req.method === "POST") { |
| 6184 | if (url.pathname === "/compliance/rule-sets" && req.method === "GET") { |
| 6200 | if (url.pathname === "/compliance/rule-sets" && req.method === "POST") { |
| 6214 | if (url.pathname === "/compliance/obligations" && req.method === "POST") { |
| 6228 | if (url.pathname.startsWith("/compliance/obligations/") && req.method === "PATCH") { |
| 6245 | if (url.pathname === "/bank/accounts" && req.method === "GET") { |
| 6258 | if (url.pathname === "/bank/accounts" && req.method === "POST") { |
| 6272 | if (url.pathname === "/bank/statement-lines" && req.method === "GET") { |
| 6286 | if (url.pathname === "/bank/statement-imports" && req.method === "POST") { |
| 6300 | if (url.pathname.startsWith("/bank/statement-lines/") && url.pathname.endsWith("/suggestions") && req.method === "GET") { |
| 6317 | if (url.pathname === "/bank/reconciliation/matches" && req.method === "POST") { |
| 6331 | if (url.pathname.startsWith("/bank/reconciliation/matches/") && req.method === "DELETE") { |
| 6347 | if (url.pathname === "/bank/reconciliation/summary" && req.method === "GET") { |
| 6365 | if (url.pathname === "/business/team" && req.method === "GET") { |
| 6378 | if (url.pathname === "/business/workspaces" && req.method === "GET") { |
| 6387 | if (url.pathname === "/business/audit-events" && req.method === "GET") { |
| 6408 | if (url.pathname === "/business/notifications" && req.method === "GET") { |
| 6422 | if (url.pathname === "/business/notifications/retry" && req.method === "POST") { |
| 6605 | if (url.pathname === "/business/settings" && req.method === "GET") { |
| 6618 | if (url.pathname === "/business/settings" && req.method === "PATCH") { |
| 6666 | if (url.pathname === "/business/settings/email/test" && req.method === "POST") { |
| 6770 | if (url.pathname === "/business/compliance-dashboard" && req.method === "GET") { |
| 6783 | if (url.pathname.startsWith("/business/compliance-tasks/") && url.pathname.endsWith("/reminder") && req.method === "POST") { |
| 6932 | if (url.pathname.startsWith("/business/compliance-tasks/") && req.method === "PATCH") { |
| 6957 | if (url.pathname === "/business/team" && req.method === "POST") { |
| 7042 | if (url.pathname.startsWith("/business/team/") && req.method === "PATCH") { |
| 7085 | if (url.pathname === "/business/team/accept" && req.method === "POST") { |
| 7092 | if (url.pathname === "/business/approvals" && req.method === "GET") { |
| 7104 | if (url.pathname === "/business/approvals" && req.method === "POST") { |
| 7141 | if (url.pathname.startsWith("/business/approvals/") && req.method === "PATCH") { |
| 7179 | if (url.pathname === "/business/api-keys" && req.method === "GET") { |
| 7192 | if (url.pathname === "/business/api-keys" && req.method === "POST") { |
| 7221 | if (url.pathname.startsWith("/business/api-keys/") && req.method === "DELETE") { |
| 7250 | if (url.pathname === "/ai/usage" && req.method === "GET") { |
| 7262 | if (url.pathname === "/admin/ai-usage" && req.method === "GET") { |
| 7277 | if (url.pathname === "/ai/command" && req.method === "POST") { |
| 7291 | if (url.pathname === "/ai-agent/command" && req.method === "POST") { |
| 7310 | if (url.pathname === "/admin/recurring/run" && req.method === "POST") { |
| 7325 | if (url.pathname === "/admin/recurring/status" && req.method === "GET") { |
| 7340 | if (url.pathname === "/admin/business-notifications/run" && req.method === "POST") { |
| 7358 | if (url.pathname === "/admin/business-notifications/status" && req.method === "GET") { |
| 7375 | if (url.pathname === "/admin/payment-recovery" && req.method === "GET") { |
| 7384 | if (url.pathname.startsWith("/admin/payment-recovery/") && url.pathname.endsWith("/retry") && req.method === "POST") { |
| 7405 | if (url.pathname === "/subscriptions" && req.method === "GET") { |
| 7414 | if (url.pathname === "/invoices" && req.method === "GET") { |
| 7425 | if (url.pathname === "/payments" && req.method === "GET") { |
| 7434 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/payment-requests/reissue") && req.method === "POST") { |
| 7456 | if (url.pathname === "/payment-requests" && req.method === "GET") { |
| 7467 | if (url.pathname === "/payment-requests" && req.method === "POST") { |
| 7487 | if (url.pathname.startsWith("/payment-requests/") && url.pathname.endsWith("/provider-intent") && req.method === "POST") { |
| 7608 | if (url.pathname.startsWith("/payment-requests/") && url.pathname.endsWith("/cancel") && req.method === "POST") { |
| 7630 | if (url.pathname.startsWith("/payment-requests/") && req.method === "GET") { |
| 7649 | if (url.pathname === "/payment-allocations" && req.method === "GET") { |
| 7662 | if (url.pathname === "/payment-allocations" && req.method === "POST") { |
| 7678 | if (url.pathname.startsWith("/payment-allocations/") && url.pathname.endsWith("/reverse") && req.method === "POST") { |
| 7700 | if (url.pathname === "/invoices" && req.method === "POST") { |
| 7722 | if (url.pathname === "/invoices/recurring/run" && req.method === "POST") { |
| 7750 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/finalize") && req.method === "POST") { |
| 7791 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/pdf") && req.method === "GET") { |
| 7806 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/archived-pdf") && req.method === "GET") { |
| 7821 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/archive") && req.method === "POST") { |
| 7838 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/restore") && req.method === "POST") { |
| 7855 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/whatsapp") && req.method === "POST") { |
| 7882 | if (url.pathname.startsWith("/invoices/") && req.method === "GET") { |
| 7897 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/payments") && req.method === "POST") { |
| 7961 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/payment-link") && req.method === "POST") { |
| 8025 | if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/email") && req.method === "POST") { |
| 8039 | if (url.pathname.startsWith("/invoices/") && req.method === "PATCH") { |
| 8066 | if (url.pathname.startsWith("/invoices/") && req.method === "DELETE") { |
| 8085 | if (url.pathname === "/purchase-orders" && req.method === "GET") { |
| 8094 | if (url.pathname === "/purchase-orders" && req.method === "POST") { |
| 8116 | if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/issue") && req.method === "POST") { |
| 8157 | if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/pdf") && req.method === "GET") { |
| 8172 | if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/archived-pdf") && req.method === "GET") { |
| 8187 | if (url.pathname.startsWith("/purchase-orders/") && req.method === "GET") { |
| 8202 | if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/payments") && req.method === "POST") { |
| 8222 | if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/email") && req.method === "POST") { |
| 8236 | if (url.pathname.startsWith("/purchase-orders/") && req.method === "PATCH") { |
| 8262 | if (url.pathname.startsWith("/purchase-orders/") && req.method === "DELETE") { |
## Legacy mobile request extraction
64 matching request call lines; method presence does not establish reachable UI or parity.
| Line | Source |
|---|---|
| 301 | return this.request("/auth/email-otp/request", { method: "POST", body: { email, mode, client: "mobile" } }); |
| 304 | return this.request(`/companies${query(params)}`); |
| 307 | return this.request("/companies", { method: "POST", body }); |
| 310 | return this.request("/subscriptions/me"); |
| 313 | return this.request("/auth/signup", { method: "POST", body: { name, email, password, phone, otp, subscriberType: "individual" } }); |
| 316 | return this.request("/auth/login", { method: "POST", body: { email, password, otp } }); |
| 319 | return this.request("/auth/password-reset", { method: "POST", body: { email, otp, newPassword } }); |
| 322 | return this.request("/ai-agent/command", { method: "POST", body: { command, ...workspaceParams() } }); |
| 325 | return this.request("/me"); |
| 328 | return this.request("/me", { method: "PATCH", body }); |
| 331 | return this.request(`/companies/${encodeURIComponent(companyId)}`, { method: "PATCH", body }); |
| 334 | return this.request("/uploads", { method: "POST", body: { files } }); |
| 337 | return this.request("/kyc/documents", { |
| 348 | return this.request("/business/workspaces"); |
| 351 | return this.request(`/customers${query(params)}`); |
| 354 | return this.request("/customers", { method: "POST", body }); |
| 357 | return this.request(`/vendors${query(params)}`); |
| 360 | return this.request("/vendors", { method: "POST", body }); |
| 363 | return this.request(`/invoices${query(params)}`); |
| 366 | return this.request("/invoices", { method: "POST", body }); |
| 369 | return this.request(`/invoices/${encodeURIComponent(invoiceId)}/finalize`, { method: "POST", body }); |
| 372 | return this.request(`/invoices/${encodeURIComponent(invoiceId)}/archive`, { method: "POST", body }); |
| 375 | return this.request(`/invoices/${encodeURIComponent(invoiceId)}/restore`, { method: "POST", body }); |
| 378 | return this.request(`/invoices/${encodeURIComponent(invoiceId)}/whatsapp`, { method: "POST", body }); |
| 381 | return this.request(`/invoices/${encodeURIComponent(invoiceId)}/payments`, { method: "POST", body }); |
| 384 | return this.request(`/payments${query(params)}`); |
| 387 | return this.request(`/credit-notes${query(params)}`); |
| 390 | return this.request("/credit-notes", { method: "POST", body }); |
| 393 | return this.request(`/customer-refunds${query(params)}`); |
| 396 | return this.request("/customer-refunds", { method: "POST", body }); |
| 399 | return this.request("/payment-reversals", { method: "POST", body }); |
| 402 | return this.request(`/purchase-orders${query(params)}`); |
| 405 | return this.request("/purchase-orders", { method: "POST", body }); |
| 408 | return this.request(`/purchase-orders/${encodeURIComponent(poId)}/issue`, { method: "POST", body }); |
| 411 | return this.request(`/vendor-bills${query(params)}`); |
| 414 | return this.request("/vendor-bills", { method: "POST", body }); |
| 417 | return this.request(`/vendor-bills/${encodeURIComponent(vendorBillId)}/payments`, { method: "POST", body }); |
| 420 | return this.request(`/vendor-credits${query(params)}`); |
| 423 | return this.request("/vendor-credits", { method: "POST", body }); |
| 426 | return this.request(`/vendor-refunds${query(params)}`); |
| 429 | return this.request("/vendor-refunds", { method: "POST", body }); |
| 432 | return this.request("/vendor-payment-reversals", { method: "POST", body }); |
| 435 | return this.request(`/reports/${encodeURIComponent(type)}${query(params)}`); |
| 438 | return this.request(`/reports/summary${query(params)}`); |
| 441 | return this.request(`/accounting/summary${query(params)}`); |
| 444 | return this.request(`/accounting/gst-summary${query(params)}`); |
| 447 | return this.request(`/bank/accounts${query(params)}`); |
| 450 | return this.request(`/bank/reconciliation/summary${query(params)}`); |
| 453 | return this.request(`/bank/statement-lines${query(params)}`); |
| 456 | return this.request(`/accounting/periods${query(params)}`); |
| 459 | return this.request(`/accounting/periods/readiness${query(params)}`); |
| 462 | return this.request("/accounting/periods/status", { method: "POST", body }); |
| 465 | return this.request(`/accounting/year-end-close/readiness${query(params)}`); |
| 468 | return this.request(`/accounting/year-end-close/preview${query(params)}`); |
| 471 | return this.request(`/business/team${query(params)}`); |
| 474 | return this.request(`/business/settings${query(params)}`); |
| 477 | return this.request("/business/settings", { method: "PATCH", body }); |
| 480 | return this.request("/business/settings/email/test", { method: "POST", body }); |
| 483 | return this.request("/business/team", { method: "POST", body }); |
| 486 | return this.request(`/business/team/${encodeURIComponent(memberId)}`, { method: "PATCH", body }); |
| 489 | return this.request(`/business/api-keys${query(params)}`); |
| 492 | return this.request("/business/api-keys", { method: "POST", body }); |
| 495 | return this.request(`/business/api-keys/${encodeURIComponent(apiKeyId)}${query(params)}`, { method: "DELETE" }); |
| 502 | return this.request(`/business/compliance-dashboard${query(params)}`); |
## Remaining gates
Complete field/action/handler/permission/schema mapping, legacy web control inventory, dynamic dispatch, actual V2 asset inspection, exact statutory calculation and inventory recognition, subscription enforcement reconciliation, Android build/signing compatibility and ACC-01–20 fixtures/results. No tests executed. New endpoints not invented. Existing routes not certified. Preserve original eight-package V3 sequence; subsequent alternative sequencing was not separately approved. Backend GC-04A PARTIAL, Gate C not executed, GC-04B unauthorized, candidate locked, production NO-GO. Documentation only; no DEV-01 acceptance.
