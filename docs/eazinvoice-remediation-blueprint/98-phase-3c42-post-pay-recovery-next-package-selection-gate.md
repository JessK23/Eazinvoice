# PHASE 3C.42 — POST-PAY-RECOVERY ARCHITECTURE / NEXT-PACKAGE SELECTION GATE

## BASELINE

- Branch: `main`
- `HEAD == origin/main == 13f8f056c053b5369c472f664881e93d69db2db1`
- Staging index empty.
- The committed 3C.41/3C.41A seven-file boundary is present in history.
- Android and unrelated workspace artifacts remain outside scope.

## DISCOVERY

The committed collection and recovery chain is operationally complete through:

`Invoice → canonical outstanding → PaymentRequest → provider intent → public token → Pay Now → Razorpay Checkout → webhook inbox → verification → recovery claim → PAY-ATOMIC → Payment → Customer Advance → Allocation → A/R → PaymentRequest completion → remaining-balance reissue`

No second financial completion authority or recovery bypass was found.

## COMMITTED PAYMENT CHAIN

PaymentRequest, public lookup/checkout preparation, Razorpay provider intent, provider evidence resolution, PAY-ATOMIC, remaining-balance reissue, and durable provider recovery are all present. Legacy direct Invoice collection remains a compatibility path and is separately credential-scoped; it is not removed by this gate.

## PAY-RECOVERY STATUS

Recovery covers durable `received`, `verified_pending`, retryable failures, and processing/expired-lease work. Duplicate delivery and the financial-commit/inbox-update failure window converge through existing provider identity and PAY-ATOMIC idempotency. PAY-ATOMIC remains the sole financial authority.

## CUSTOMER COLLECTION STATUS

Ordinary invoice-specific Razorpay collection is sufficiently complete to defer another basic collection surface. Public token lookup, stale-request handling, checkout preparation, browser checkout, server verification, recovery, completion, and remaining-balance backend reissue are present. The browser is not financial authority.

## QR / UPI READINESS

QR/UPI is not automatically covered by Razorpay Checkout. Dynamic QR or UPI intent may introduce distinct provider resources, expiry, identity, webhook lineage, and replay semantics. It should receive its own readiness gate after the credential/recovery lineage question is resolved; it is not selected now.

## NOTIFICATION / DELIVERY READINESS

Existing email/document delivery and WhatsApp sharing are operational capabilities, but there is no dedicated PaymentRequest delivery-attempt authority tying a request, recipient, channel, retry, and delivery result together. This is non-financial and valuable, but lower priority than preserving verifiability of already-ingested payment evidence.

## SETTLEMENT READINESS

The repository distinguishes captured Payment from later bank settlement, but does not yet provide a provider payout/settlement-batch authority with settlement ID, gross amount, gateway fee, GST on fee, net amount, settlement date, or Payment-to-payout linkage. Settlement requires a separate architecture gate and should follow credential-lineage hardening.

## BANKING RECONCILIATION READINESS

Banking can represent bank accounts, statements, payments, refunds, reversals, and matching, but it does not yet have a canonical provider payout/settlement batch that can explain many captured Payments becoming one net bank credit. Banking must not equate provider capture with bank receipt. Settlement identity is a prerequisite.

## GATEWAY FEE / GST READINESS

No provider fee or gateway-GST authority was found in the captured-payment path. The chart and accounting engine are capable of governed journals, but the economic event and source evidence for gateway deductions are not defined. This follows settlement identity and requires its own accounting design decision; no accounting change is authorized here.

## CUSTOMER RECEIPT READINESS

PaymentRequest completion and receipt-first accounting exist. A dedicated customer-downloadable receipt/tax-document artifact is not established, but it is a product enhancement rather than a prerequisite to safe payment capture/recovery.

## REMAINING-BALANCE FLOW

PAY-REQ-03A provides authoritative creation of a new request for current outstanding balance without automatically delivering it. A merchant-facing workflow and delivery package remain future work, but the financial authority is already in place.

## LEGACY COLLECTION PATHS

Legacy Invoice payment/order paths remain present and business-credential-scoped. They are compatibility surfaces, not grounds to redesign the committed PaymentRequest chain. Future retirement/migration can be planned separately.

## CREDENTIAL ROTATION

This is the highest-priority remaining dependency. Business Razorpay settings replace the current webhook secret, while provider recovery records retain merchant lineage and raw signature evidence but no credential/version identifier or historical verification authority. Recovery resolves the current business credentials.

Therefore, an event durably received before webhook-secret rotation may fail verification after rotation even though its stored signature was valid under the previous secret. That can send legitimate captured evidence to terminal/manual review and undermine the recovery guarantee.

## RECOVERY OPERATIONS

API/admin list and retry operations are sufficient for the present architecture. A dedicated Web operator UI is useful later but is not a correctness prerequisite.

## SECURITY

Opaque public tokens, server-side checkout preparation, business merchant credentials, raw-body webhook verification, and redacted recovery projections remain appropriately separated. No new public/browser financial authority was found.

## PERSISTENCE / CONCURRENCY

The existing PostgreSQL state/mutation boundary, advisory/row-lock/CAS conventions, and persisted recovery claims are structurally reusable. Live multi-process PostgreSQL behavior remains an environmental validation gap, not a reason to invent another persistence authority at this selection stage.

## RUNTIME VALIDATION

Local deterministic suites cover the committed chain. Live Razorpay sandbox delivery, real process restart, browser E2E, and live multi-worker PostgreSQL recovery remain unverified. These should be planned as runtime validation, not confused with missing architecture.

## CANDIDATE RANKING

1. **PAY-CRED-ROTATE-01 — Provider Credential-Version / Rotation Recovery Readiness**: highest operational and financial-recoverability risk; smallest prerequisite; directly protects durable recovery.
2. **PAY-SETTLE-01 — Provider Settlement/Payout Authority Readiness**: major financial dependency for net bank receipts, fees, and Banking reconciliation, but should follow credential lineage hardening.
3. **PAY-NOTIFY-01 — PaymentRequest Delivery Authority**: useful, non-financial, and independently reusable.
4. **PAY-REMAIN-WEB-01 — Remaining-Balance Workflow Exposure**: customer/merchant value, but backend authority already exists.
5. **PAY-RECEIPT-01 — Customer Receipt/Confirmation**: useful product layer, not a payment-integrity prerequisite.
6. **PAY-QR-UPI-01 — Dynamic QR/UPI**: new collection surface with provider-specific identity and expiry work; should not precede the credential gate.
7. **BANK-PAY-RECON-01 — Payment-to-Bank Reconciliation**: blocked by settlement-batch/net-payout authority.
8. **PAY-FEE-01 — Gateway Fee/GST Accounting**: blocked by authoritative settlement evidence and event timing.
9. **PAY-RECOVERY-OPS-01 — Operator UI**: API authority is currently sufficient.
10. **PAY-RUNTIME-01 — Live Runtime Validation**: important validation work, but not the smallest architecture implementation dependency.

## ARCHITECTURAL BLOCKERS

Before safely scaling collection or committing to settlement, EazInvoice needs a decision on whether business webhook credentials are versioned/retained for recovery, how old signatures are verified after rotation, and how revocation differs from historical verification. Do not store secrets in recovery records; establish a secure version/reference authority.

## SELECTED NEXT PACKAGE

**PAY-CRED-ROTATE-01 — Provider Credential-Version and Rotation Recovery Readiness Gate**

## RATIONALE

An already-captured provider event can be durably preserved yet become unverifiable solely because the business rotated its webhook secret. That is a direct gap in the newly committed recovery promise and has greater financial correctness risk than adding QR/UPI, notifications, or customer presentation work.

## ALLOWED NEXT BOUNDARY

Read-only architecture/readiness discovery only:

- inspect current credential storage and rotation semantics;
- define secure credential version/lineage metadata;
- define verification behavior for pre-rotation events;
- define revocation and retention rules;
- map legacy Invoice and PaymentRequest webhook paths;
- define the smallest surgical implementation package and tests.

## FORBIDDEN SCOPE

No implementation, secret redesign, QR/UPI, settlement, payout, gateway fee/GST, Banking reconciliation, notifications, receipt UI, Pay Now redesign, Android/mobile, tiers, Expense, Quotation, or Eazy work in this selection gate.

## TESTS

Focused committed-payment regression: **101/101 passed**, covering PaymentRequest, public PaymentRequest, provider intent/evidence, provider recovery, provider identity, PAY-ATOMIC, Payment Allocation, Customer Advance, Credit Notes, Banking boundaries, and credential isolation.

`npm run lint`, `npm run build`, `npm run db:verify-state`, and `npm run db:verify-reports` passed. `git diff --check` passed and the index remained empty.

## LIVE RAZORPAY

UNVERIFIED — no live provider credentials/sandbox delivery was used.

## LIVE POSTGRESQL

UNVERIFIED — multi-process runtime concurrency was not exercised against a live deployment. Existing local PostgreSQL state/report verification passed.

## ENVIRONMENTAL LIMITATIONS

The workspace retains the known Android modification and unrelated untracked artifacts. The broader suite’s known `db.example.com` DNS failure is environmental and unrelated to this selection. No files were modified other than this report.

## FILES CHANGED

Only this report was created:

`docs/eazinvoice-remediation-blueprint/98-phase-3c42-post-pay-recovery-next-package-selection-gate.md`

Reports 96 and 97 were not modified.

## STAGING / COMMIT / PUSH

NONE.

## REPORT

Report 98.

## FINAL VERDICT

**READY FOR PAY-CRED-ROTATE-01 READINESS / ARCHITECTURE GATE**
