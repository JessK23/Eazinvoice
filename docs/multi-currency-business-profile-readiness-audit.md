# EazInvoice Multi-Currency & Business Profile Readiness Audit

Audit date: 2026-09-14

Branch: `main`

Current commit inspected: `f02f4a8e08f75d1181040c7b94358a0dbe20aaf4`

## 1. Executive Verdict

Final readiness verdict: PARTIAL.

EazInvoice can store and display a currency code on several document records, and the Web invoice flow exposes a small currency selector. That is field/display support, not accounting-grade multi-currency support.

EazInvoice should not claim multi-currency accounting yet. The repository does not show an authoritative business/base currency, reporting currency, exchange-rate model, source/base amount split, realized or unrealized FX treatment, currency-aware receivables/payables, or reporting policy for mixed-currency books.

This evidence-quality review changed one verdict from the first audit: Paid KYC by country/entity moved from PASS to PARTIAL because the repository shows meaningful country/entity KYC validation and paid-plan KYC gating, but onboarding can intentionally bypass full KYC submission and the evidence does not establish complete legal/KYC enforcement across every paid account state.

This review modified only this report. The pre-existing Android/mobile/AAB worktree changes remain preserved unrelated work.

## 2. Capability Matrix

| Area | Verdict | Field/display support | Transactional support | Accounting-ledger support | Reporting support | Compliance/tax support |
| --- | --- | --- | --- | --- | --- | --- |
| Business profile identity | PARTIAL | Company/profile fields exist for entity type, country, GST/PAN, tax ID, registration number, KYC status, and documents. | Profiles can be created and updated through `/companies`. | No profile-level base currency or reporting currency drives accounting. | Reports can scope by business/company, not by profile currency or jurisdiction. | India/non-India KYC hints exist; broader statutory profile is incomplete. |
| Paid KYC by country/entity | PARTIAL | Web subscription form adapts country/entity KYC fields. | Paid plan creation checks for submitted KYC and rejected status. | Not applicable. | Admin subscription/KYC views exist. | Country/entity validation exists, but onboarding bypass and full approval semantics are not end-to-end legal enforcement. |
| Base/accounting currency | NOT IMPLEMENTED | No material field found. | No contract found. | No authoritative base currency found. | No reporting currency found. | Not implemented. |
| Document currency | PARTIAL | Invoice, PO, vendor bill, payment, journal, bank account, subscription fields exist. | API accepts/persists currency strings, usually defaulting to INR. | Journals carry one currency but no source/base amount split. | Row-level currency appears, totals are not currency-safe. | INR GST flow filters or labels as INR. |
| Multi-currency accounting | NOT IMPLEMENTED | Currency labels exist. | Documents can carry non-INR currency strings. | No FX posting, gain/loss, remeasurement, or currency subledger policy. | Financial statements aggregate numbers directly. | No international tax accounting model. |
| Reporting currency | NOT IMPLEMENTED | Some rows display document currency. | Not applicable. | Not applicable. | Postgres summary returns `currency: "INR"` while summing all visible rows. | India compliance reports are INR/GST-focused. |
| Web parity | PARTIAL | Web invoice UI has currency selector and tax label changes. | Web can send document currency. | Web does not define accounting currency policy. | Dashboard/report UI contains many INR hard-coded totals. | Subscription/KYC and compliance screens are India-forward with partial non-India KYC. |
| Android/mobile parity | PARTIAL | Mobile renders record currency when present. | Mobile create actions send INR only. | No mobile FX/accounting controls. | Mobile reports default to INR/en-IN formatting. | GST/TDS review is available, INR-centric. |
| WordPress parity | PARTIAL | Plugin form accepts a currency selector. | Plugin records and sends allowed currency codes. | No plugin-side accounting support. | Plugin admin/report totals are INR-first. | GST-oriented workflow copy and totals. |
| AI Agent compatibility | PARTIAL | AI parser detects several currencies. | Agent can propose/create drafts with parsed currency. | Agent summaries/posting assumptions are INR/single-currency. | Agent facts hard-code INR totals and sum mixed amounts. | GST/TDS tools are India-centric; tax ID exposure is minimized in summaries. |
| Tax ID security | PARTIAL | Masking exists in selected tax-registration and mobile/AI summary paths. | Raw identifiers are stored in business/customer/vendor/user records. | Not applicable. | Dashboard can display raw PAN/GST values. | Authorization/RLS exists in surrounding business data, but field-level redaction/encryption is not evidenced. |

## 3. Evidence-Backed Findings By Subsystem

### Database schema and migrations

Material evidence:

- `database/migrations/003_core_business_tables.sql` creates `eazinvoice_business_profiles` with `entity_type`, GST/PAN fields, and JSON `record`, but no `country`, `base_currency`, or `reporting_currency` normalized columns.
- The same migration creates `eazinvoice_invoices`, `eazinvoice_purchase_orders`, and `eazinvoice_payments` with a `currency` text column.
- `database/migrations/008_accounting_foundation.sql`, `009_accounting_journals_and_books.sql`, `015_vendor_bills_purchase_accounting.sql`, `018_bank_cash_accounts_reconciliation.sql`, and `023_transactional_financial_persistence.sql` add/default currency fields for ledgers, journals, vendor bills, bank accounts, and statement lines, almost always defaulting to `INR`.
- `database/migrations/012_canonical_business_identity.sql` creates canonical business/workspace tables and business IDs but does not add currency foundations.

Conclusion: schema supports document-level currency fields, not an accounting-grade multi-currency model.

### API models, routes, and services

Material evidence:

- `apps/api/src/store.js:createCompany` stores `entityType`, `country`, `gstNumber`, `panNumber`, `taxId`, `registrationNumber`, KYC fields, and uploaded document references.
- `apps/api/src/server.js:validatePaidKycInput` validates India individual/freelancer/consultant, India company/group, non-India individual, and non-India company/group differently.
- `apps/api/src/server.js:/companies` lets onboarding profiles skip full KYC validation via `profilePurpose: "onboarding"`, then records `kycStatus: "not_submitted"`.
- `apps/api/src/server.js` paid subscription/order paths check for submitted KYC documents and block rejected KYC before paid plan progress.
- `apps/api/src/store.js:createInvoice`, `createPurchaseOrder`, `createVendorBill`, payment, refund, credit, opening-balance, year-end, and manual-journal paths preserve a `currency` field or default to `INR`.

Conclusion: business identity and paid KYC are meaningfully present but partial; document-level currency is present but shallow.

### Accounting and posting logic

Material evidence:

- `apps/api/src/accounting-service.js:persistJournal` persists a single journal `currency`.
- `postInvoiceIssued`, `postPaymentCaptured`, `postVendorBillPosted`, `postVendorPaymentCaptured`, credit-note, refund, and reversal posting functions pass through document/payment currency or default to `INR`.
- `apps/api/src/financial-reporting-service.js` normalizes amounts through minor units and returns plain numeric money values. It does not group by currency or convert to a business/reporting currency.
- `apps/api/src/postgres-accounting.js` syncs invoice/PO rows into journal entries and lines using row currency, but trial balance and summaries aggregate debit/credit amounts without conversion.

Conclusion: single-currency accounting is supported. Multi-currency accounting is not implemented.

### Document lifecycle and templates

Material evidence:

- `apps/api/src/server.js` document print/PDF HTML uses document totals and tax values directly, and document email/share amount uses `${document.currency || "INR"} ${Number(document.total || 0).toFixed(2)}`.
- `apps/web/invoice.html` exposes a document currency selector for INR/USD/EUR/GBP/AED.
- `apps/web/invoice.js` maps currency to symbols and tax-label rules, but those are UI/display rules.

Conclusion: PDFs/print/email can display a document currency label. They do not prove FX, base-currency accounting, or statutory multi-currency treatment.

### Reporting logic

Material evidence:

- `apps/api/src/postgres-reporting.js:getInvoiceStats`, `getPurchaseOrderStats`, `getPaymentStats`, and `getMonthlyTrend` sum totals directly.
- `summarizePostgresReports` returns `currency: "INR"` for aggregate reports.
- `apps/api/src/store.js:getBusinessComplianceDashboard` filters finalized invoices, issued POs, and recognized vendor bills to `String(currency).toUpperCase() === "INR"` before computing GST/compliance financials.
- `apps/web/dashboard.js` contains many hard-coded `INR` labels for revenue, expenses, profit, receivables, payables, GST, plan pricing, and report tables.

Conclusion: reports are not safe for mixed-currency financial statements.

### GST and tax handling

Material evidence:

- `apps/api/src/compliance-engine.js` validates India-oriented GST/PAN patterns and generates India statutory reminders including GST, TDS, income tax, MCA, IEC, and audit tasks.
- `apps/api/src/store.js` creates tax registrations, masks GST/PAN for public tax profile helpers, and creates GST transaction snapshots.
- GST summaries include explicit limitations that they are internal/prepared review outputs, not filing-grade returns.

Conclusion: India INR GST/TDS readiness is materially stronger than international tax readiness. Non-India tax support is currently KYC/profile intake, not jurisdiction-specific tax reporting.

### Tests and validation scripts

Material evidence:

- `tests/api.test.js` includes tests for onboarding profile without KYC documents, country/entity paid KYC handling, paid subscriptions requiring submitted KYC, rejected KYC blocking, and admin KYC review.
- `tests/api.test.js` includes GST/tax profile masking assertions.
- `scripts/postgres-p21b-validate.mjs` and `scripts/postgres-p21c-validate.mjs` use INR fixtures for financial persistence and reporting validation.
- Mobile/web shell tests use INR fixtures.

Conclusion: tests validate KYC, India compliance, and INR financial persistence. They do not validate mixed-currency accounting correctness.

## 4. Hard-Coded Or Implicit INR Assumptions

Material single-currency assumptions found:

- API defaults: invoices, POs, vendor bills, payments, subscriptions, payment links, journals, opening balances, year-end close, bank accounts, and bank statement lines default to `INR`.
- Reporting: `apps/api/src/postgres-reporting.js` returns aggregate `currency: "INR"` while summing all visible invoice/PO/payment rows.
- Compliance: `getBusinessComplianceDashboard` includes only INR documents for GST/compliance financials.
- Web dashboard: revenue, expenses, profit, receivables, payables, GST, report cards, plan pricing, and several payment/report modals hard-code INR display.
- Android/mobile: `Intl.NumberFormat("en-IN")` is used; mobile create flows submit `currency: "INR"`; mobile reports default to INR.
- WordPress: plan pricing/admin totals are INR-first; plugin record currency support exists but not full report parity.
- AI Agent: business facts and draft calculations render INR totals; parser defaults to INR unless the command says otherwise.
- Tests/scripts: financial validation fixtures are INR-only.

These are not defects for an INR-first product. They are blockers for claiming accounting-grade multi-currency support.

## 5. Business Profile And Legal Identity Readiness

Status: PARTIAL.

Strong evidence:

- Store model supports business name/legal name/business type/entity type/country/GST/PAN/tax ID/registration number/KYC status/document references.
- Web subscription KYC adapts fields by India vs non-India and individual vs company/group.
- Tests cover India freelancer GST removal, US company tax/registration fields, blocked GB consultant with no tax ID/document, onboarding without KYC, paid subscription KYC requirement, and rejected KYC blocking.

Contradictory or limiting evidence:

- Onboarding intentionally bypasses full KYC validation and creates `kycStatus: "not_submitted"`.
- Core business profile migrations do not normalize country/tax ID/base currency fields; some values live only in JSON records.
- No legal entity registry verification, document verification provider, statutory country catalog, or complete jurisdiction policy was found.

Verdict remains PARTIAL.

## 6. Security And Privacy Treatment Of Tax Identifiers

Status: PARTIAL.

What is protected or minimized:

- Tax registration public helpers return masked GST/PAN/TAN fields.
- TDS transaction snapshots store `vendorPanMasked`.
- AI Agent customer/vendor summaries return booleans like `hasGstin` rather than raw GST/PAN values.
- Business audit tests assert SMTP password text is not leaked in audit payloads.
- Sensitive business routes are covered by authentication and business/workspace authorization tests.

What remains exposed or unverifiable:

- User profile can store raw `panNumber` and `aadhaarNumber`.
- Company, customer, and vendor records store raw `gstNumber`, `panNumber`, `taxId`, and `registrationNumber`.
- Web dashboard/access views render company/customer/vendor PAN/GST fields directly to authorized users.
- KYC `documentFiles` are stored on company records; no encryption-at-rest or file redaction contract was evident in the audited code.
- This review did not find field-level encryption, per-field API redaction policy, or exhaustive response-shaping tests for every tax ID path.

Verdict remains PARTIAL.

## 7. Multi-Currency Accounting Gap Analysis

The existing repository shows five distinct layers that should not be conflated:

- Field/display support: present in document records, Web invoice UI, WordPress forms, and row-level displays.
- Transactional support: partial; APIs can receive and persist document currency strings.
- Accounting-ledger support: not implemented; journal entries use one currency field and one numeric amount basis.
- Reporting support: not implemented; reports sum numbers directly and often label totals INR.
- Compliance/tax support: INR/India-oriented; non-INR and non-India statutory reporting are not implemented beyond KYC/profile intake.

Missing architecture:

- Authoritative business/base currency.
- Reporting currency policy.
- Exchange-rate table/provider/manual override model.
- Source amount and base amount on financial events, journals, receivables, payables, payments, refunds, credits, and bank transactions.
- Realized FX gain/loss on settlement.
- Unrealized FX remeasurement for open receivables/payables/bank balances.
- Currency-aware ageing, payment application, overpayment validation, reconciliation, and write-off rules.
- Mixed-currency trial balance and financial statement policy.

## 8. Surface Parity

### Web

Status: PARTIAL.

The Web invoice form supports several currency choices and adjusts tax labels. It also has adaptive KYC fields. However, dashboard/report/accounting/compliance views remain INR-heavy and do not warn that aggregate totals may be unsafe when mixed currencies exist.

### Android/mobile

Status: PARTIAL.

The mobile app displays record currency where the API returns one, but its local money formatting is `en-IN`, create flows submit `INR`, GST defaults remain prominent, and reports/compliance are INR-oriented.

### WordPress

Status: PARTIAL.

The WordPress plugin accepts allowed currency codes for draft/lead records and displays record currency in some places. Admin pricing, dashboard totals, and plan/report messaging are INR-first and do not provide accounting-grade multi-currency parity.

### AI Agent/API

Status: PARTIAL.

The API accepts document currencies in several payloads. The AI parser can detect INR/USD/AUD/EUR/GBP and produce draft payloads. But the AI Agent report facts, business summaries, top customer/vendor totals, overdue totals, and draft calculation copy are INR/single-currency assumptions unless corrected by future report contracts.

## 9. Risks Of Adding Multi-Currency Later

- Existing document rows may have non-INR currency with no historical exchange rate, making retroactive base reporting ambiguous.
- Existing journals have one numeric amount and one currency, so converting old posted entries may require migration policy and audit notes.
- Reports currently sum mixed currencies without grouping; adding multi-currency later must avoid silently changing historical totals.
- Payment application currently compares numeric amount to balance; cross-currency payments need explicit settlement currency and rate.
- GST/TDS reports intentionally filter INR, but non-INR tax documents need explicit classification instead of disappearing from compliance views.
- AI Agent could produce confident summaries from mixed-currency data unless report APIs return currency-scope metadata and warnings.

## 10. Recommended Implementation Sequencing - Future Work Only

1. Define business currency foundations: base currency, reporting currency, locale, timezone, tax jurisdiction, financial year, and effective dates.
2. Add party defaults: customer/vendor preferred currency, billing locale, tax registration country/type, exemption and reverse-charge/import-export indicators.
3. Add FX data model: exchange rate, rate source, rate date, source amount, base amount, reporting amount, and rounding difference metadata.
4. Update document lifecycle: invoices, POs, vendor bills, credit notes, refunds, payments, bank lines, and payment links should carry explicit source/base fields.
5. Update accounting posting: journals and lines should persist source currency/source amount plus base currency/base amount and FX gain/loss entries.
6. Update reports: group by currency by default; show converted reporting totals only when every row has authoritative FX data.
7. Keep India GST/TDS reports scoped to INR/India rules until a separate international tax engine exists.
8. Update Web, Android, and WordPress surfaces after backend contracts are stable.
9. Update AI Agent tools to declare currency scope, refuse unsafe mixed-currency totals, and ask for missing FX details.
10. Add regression tests for mixed-currency documents, payment application, reports, GST exclusion/classification, AI summaries, and migration of existing records.

## 11. What Is Safe Today?

Safe to claim today:

- EazInvoice is INR-first.
- EazInvoice can store or display a `currency` value on some documents and financial records.
- The Web invoice form can create documents with selected non-INR currency labels.
- The WordPress plugin can send selected currency codes for some draft/lead records.
- The AI assistant can parse some non-INR currency mentions for draft creation.
- India-oriented GST/TDS readiness exists for internal review workflows, especially where records are INR.

Not safe to claim today:

- Multi-currency accounting.
- Consolidated multi-currency reporting.
- Foreign-currency receivables/payables with settlement gains/losses.
- Exchange-rate-aware payment application.
- FX remeasurement for open balances.
- Reporting currency conversion.
- Jurisdiction-complete VAT/sales-tax compliance outside India.
- AI Agent financial advice or reporting that safely combines multiple currencies.

Precise distinction:

EazInvoice may currently be able to store or display a currency on some documents, but that is not equivalent to multi-currency accounting. Until there is an authoritative business/base currency, exchange-rate model, posting rules, realized/unrealized FX treatment, currency-aware receivables/payables, and reporting policy, the product should not claim accounting-grade multi-currency capability.

## 12. Evidence Appendix

Most important repository evidence reviewed:

- `apps/api/src/store.js:createCompany`
- `apps/api/src/store.js:updateCompany`
- `apps/api/src/store.js:createCustomer`
- `apps/api/src/store.js:createVendor`
- `apps/api/src/store.js:createInvoice`
- `apps/api/src/store.js:createPurchaseOrder`
- `apps/api/src/store.js:createVendorBill`
- `apps/api/src/store.js:getBusinessComplianceDashboard`
- `apps/api/src/store.js:createBankAccount`
- `apps/api/src/store.js` tax registration, GST snapshot, TDS transaction, payment, refund, credit note, opening balance, year-end close, and manual journal paths
- `apps/api/src/server.js:validatePaidKycInput`
- `apps/api/src/server.js:/companies`
- `apps/api/src/server.js` paid subscription/order KYC blockers
- `apps/api/src/server.js` document print/PDF and email/share output
- `apps/api/src/accounting-service.js:persistJournal`
- `apps/api/src/accounting-service.js` invoice/payment/vendor bill/refund/credit posting functions
- `apps/api/src/financial-reporting-service.js`
- `apps/api/src/postgres-accounting.js`
- `apps/api/src/postgres-core-sync.js`
- `apps/api/src/postgres-financial-sync.js`
- `apps/api/src/postgres-reporting.js:summarizePostgresReports`
- `apps/api/src/compliance-engine.js`
- `apps/api/src/ai-assistant.js`
- `apps/api/src/ai-agent.js`
- `apps/api/src/ai-llm.js`
- `apps/web/invoice.html`
- `apps/web/invoice.js`
- `apps/web/dashboard.js`
- `apps/web/access.js`
- `apps/web/subscription.html`
- `apps/web/subscription.js`
- `apps/web/onboarding.html`
- `apps/web/onboarding.js`
- `apps/mobile/app.js`
- `plugins/eazinvoice-billing-workspace-msmes/src/index.php`
- `plugins/eazinvoice-billing-workspace-msmes/admin.html`
- `database/migrations/003_core_business_tables.sql`
- `database/migrations/008_accounting_foundation.sql`
- `database/migrations/009_accounting_journals_and_books.sql`
- `database/migrations/012_canonical_business_identity.sql`
- `database/migrations/015_vendor_bills_purchase_accounting.sql`
- `database/migrations/018_bank_cash_accounts_reconciliation.sql`
- `database/migrations/023_transactional_financial_persistence.sql`
- `tests/api.test.js`
- `scripts/postgres-p21b-validate.mjs`
- `scripts/postgres-p21c-validate.mjs`

## 13. Evidence Review Outcome

Verdicts changed during evidence review:

- Paid KYC by country/entity: PASS -> PARTIAL.

Verdicts retained:

- Business profile identity: PARTIAL.
- Base/accounting currency: NOT IMPLEMENTED.
- Document currency: PARTIAL.
- Multi-currency accounting: NOT IMPLEMENTED.
- Reporting currency: NOT IMPLEMENTED.
- Web parity: PARTIAL.
- Android/mobile parity: PARTIAL.
- WordPress parity: PARTIAL.
- AI Agent compatibility: PARTIAL.
- Tax ID security: PARTIAL.

No source code or database migrations were modified.
