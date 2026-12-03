# EazInvoice — Phase 3C.9A Payment / Settlement / Reconciliation Architecture Gate

Read-only architecture gate. The existing uncommitted 3C.9 files were preserved and evaluated as candidate work, not accepted production architecture.

## 1. Baseline

| Check | Result |
|---|---|
| Repository | `C:\Users\Jess\Documents\eazinvoice` |
| Branch | `main` |
| HEAD | `f5cafe6a67bdbf5aadda7379f3ba80f7d5faa0ef` |
| origin/main | Same SHA |
| Staged files | None |
| Pre-existing tracked change | `android/app/build.gradle` |
| Candidate 3C.9 changes | Preserved unchanged |

## 2. Working-tree distinction

Committed production baseline is the code at `f5cafe6…`. The following are uncommitted 3C.9 candidate files and were not treated as authoritative:

- `apps/web/dashboard.html`
- `apps/web/dashboard.js`
- `tests/banking-web-exposure.test.js`
- `docs/eazinvoice-remediation-blueprint/44-phase-3c9-completion-report.md`

This gate created only Report 45. No candidate file was modified, staged, reverted, or committed.

## 3. Executive architecture finding

EazInvoice already has a reusable Payment entity and meaningful payment lifecycle. It supports multiple payments against one Invoice or Vendor Bill, partial payment, payment status, outstanding balance, payment date, method, references, gateway identifiers, reversals, refunds/credits, accounting posting, idempotency keys, and business scoping.

It does **not** yet have a first-class Payment Allocation model. A Payment is directly tied to exactly one `invoiceId` or one `vendorBillId`. One payment cannot currently allocate across multiple documents, and bank reconciliation does not persist a relationship to a Payment object or commercial document; it persists a reconciliation match to the posted accounting source lineage.

Therefore a payment foundation is not missing, but allocation is an extendable future capability. Banking does not need to wait for a payment rebuild. The 3C.9 candidate is structurally valid, provided it is understood as reconciliation of existing posted payment/accounting events—not as full allocation or settlement orchestration.

## 4. Current Invoice payment model

| Concern | Status | Production evidence |
|---|---|---|
| Create payment | IMPLEMENTED | `POST /invoices/:id/payments`; `store.recordInvoicePayment` |
| Retrieve payments | IMPLEMENTED | `GET /payments`; `listInvoicePayments` |
| Update/delete payment | ABSENT | No general payment update/delete route |
| Reversal | IMPLEMENTED | `/payment-reversals`; reversal store methods |
| Partial payment | IMPLEMENTED | `validatePaymentApplication` and balance-based amount validation |
| Multiple payments per invoice | IMPLEMENTED | `state.payments.filter(payment.invoiceId === invoiceId)` |
| One payment across invoices | ABSENT | Payment stores one `invoiceId`; no allocation collection |
| Overpayment | BLOCKED | Amount greater than pending balance rejected |
| Outstanding balance | IMPLEMENTED | `refreshInvoicePaymentStatus` and effective payment totals |
| Currency/date/method | IMPLEMENTED | Payment fields `currency`, `paymentDate`, `mode` |
| Reference/provider IDs | PARTIAL | `reference`, `gatewayPaymentId`, `gatewayOrderId`, `gateway` exist |
| Idempotency | IMPLEMENTED when key supplied | `idempotencyKey` resource-scoped to invoice |
| Refund/credit | IMPLEMENTED as separate flows | Credit notes and customer refunds |
| Accounting posting | IMPLEMENTED | `postPaymentCaptured` via accounting authority |
| Bank linkage | PARTIAL | Payment journal is a reconciliation candidate; no direct bank ID |
| Allocation linkage | ABSENT | No payment allocation object |
| Tenant/business scope | IMPLEMENTED | server workspace access plus payment `businessId` |
| Entitlement | IMPLEMENTED for existing record writes | workspace write authorization; payment-link feature gate where applicable |

Invoice status is derived from effective captured payments, excluding posted reversal amounts. Payment status and reconciliation status are separate concepts even though no explicit reconciliation field exists on the Payment record.

## 5. Current Vendor Bill payment model

| Concern | Status | Production evidence |
|---|---|---|
| Create payment | IMPLEMENTED | `POST /vendor-bills/:id/payments`; `store.recordVendorBillPayment` |
| Separate Payment entity | IMPLEMENTED | Same `state.payments` collection with `vendorBillId` and `vendorId` |
| Partial/multiple payment | IMPLEMENTED | Effective vendor payments and balance validation |
| Bill status/balance | IMPLEMENTED | `refreshVendorBillPaymentStatus` |
| Bank account/reference fields | PARTIAL | Generic `mode`, `reference`, gateway fields; no bank-account ID |
| Accounting event | IMPLEMENTED | `postVendorPaymentCaptured`, source type `vendor_payment` |
| Bank transaction | PARTIAL | Payment posting becomes an internal bank candidate when mapped to a bank ledger account |
| Reconciliation link | PARTIAL | Candidate/match lineage, not Payment allocation |
| Idempotency | IMPLEMENTED when key supplied | Vendor-bill/payment/idempotency-key lookup |
| Reversal | IMPLEMENTED | `/vendor-payment-reversals` and reversal store logic |
| Unmatch effect | IMPLEMENTED as reconciliation-only | Current unmatch changes match status, not payment/bill state |

## 6. PO / WO payment semantics

PO/WO payment is explicitly disabled in production: `recordPurchaseOrderPayment` throws that PO/WO payments are disabled and directs payables to Vendor Bills or a future controlled advance-payment workflow.

Therefore:

- PO can be paid directly: **NO**.
- WO can be paid directly: **NO**.
- Current lifecycle: **PO/WO → Vendor Bill → Vendor Bill Payment**.
- PO advance/vendor advance/prepayment/deposit/allocation: **ABSENT / FUTURE CONTRACT**.
- PO/WO must not be marked paid merely because a Vendor Bill or payment exists.

## 7. Expense settlement readiness

**PARTIAL FOUNDATION.** Accounting posting, Payment records, Bank accounts, statement import, reconciliation, DocumentService, and reporting primitives are reusable. A direct Expense entity, approval lifecycle, tax contract, payment relationship, and accounting source contract are still missing. Expense should later reuse Payment and reconciliation concepts but requires a new domain contract first.

## 8. Current Banking model

| Capability | Current state |
|---|---|
| Bank accounts | Persisted `bankAccounts`; business-scoped; creation creates/links a ledger account |
| Statement transactions | Persisted `bankStatementLines` |
| Import | Manual statement-line import with normalization and fingerprint duplicate detection |
| Candidates | Backend `suggestBankStatementMatches` |
| Match | Persisted `bankReconciliationMatches` |
| Unmatch | Changes match status to `unmatched`; refreshes statement line state |
| Summary | Backend reconciliation summary calculates book/statement/difference values |
| Payment relationship | Indirect through accounting journal source lineage |
| Commercial document relationship | No direct relationship |
| Accounting effect | Match/unmatch do not create or reverse journals |
| Scope | Business and workspace authorization enforced by API layer |

## 9. Current Match semantics

Current flow:

```text
Statement line
  → backend builds internal bank candidates from posted accounting journal lines
  → candidate sourceType/sourceId validated
  → exact direction/currency/amount/date compatibility checked
  → bankReconciliationMatches record created
  → statement line matchedAmount/status refreshed
```

The internal candidate can originate from `payment`, `vendor_payment`, customer/vendor payment reversal, customer/vendor refund, or manual accounting source. Match therefore represents:

**Bank Transaction ↔ existing posted accounting source/journal lineage**, with source IDs that may point to a Payment or settlement-related event.

It does not create a Payment, allocate a Payment, create a journal, link directly to an Invoice, or link directly to a Vendor Bill. Candidate compatibility and duplicate prevention are server-owned.

## 10. Current Unmatch semantics

`unmatchBankReconciliation(matchId)` validates business scope, changes the persisted match status to `unmatched`, records actor/time metadata, refreshes the statement line reconciliation state, and persists.

It does not:

- reverse accounting;
- delete a Payment;
- change Invoice paid status;
- change Vendor Bill paid status;
- delete the bank statement line;
- create a reversal journal.

## 11. Payment / Allocation / Reconciliation / Accounting separation

| Concept | Current classification |
|---|---|
| Payment | SEPARATE persisted entity, but document-directed |
| Payment Allocation | ABSENT as a first-class object |
| Bank Reconciliation | SEPARATE persisted match record |
| Accounting Posting | SEPARATE backend journal authority |
| Payment ↔ Accounting | Payment creates a source-linked accounting event |
| Bank Transaction ↔ Accounting | Reconciliation candidate is derived from posted bank-ledger journal lines |
| Bank Transaction ↔ Payment | INDIRECT through journal `sourceType/sourceId` |

The model is not fully conflated, but it is not yet allocation-ready.

## 12. Existing Payment entity suitability

**EXTENDABLE EXISTING OBJECT.** The `state.payments` record already contains a stable ID, document foreign key, business/owner scope, amount, currency, method, date, reference, notes, status, gateway/provider references, and reversal lineage. It can support later allocation references without replacing the payment foundation.

Its current limitation is cardinality: exactly one commercial document reference per payment. That is suitable for current manual invoice/bill payment and can be extended later.

## 13. Payment Allocation decision

**NEW ALLOCATION MODEL LIKELY REQUIRED LATER.** Current behavior supports multiple Payments → one Document, but not one Payment → multiple Documents, unallocated balances, customer credit allocation, vendor advances, or reallocations. Do not add an allocation table in this gate.

## 14. Payment Request / Intent decision

**EXTENDABLE EXISTING OBJECT, but not currently a first-class Payment Request.** Invoice `paymentLink` and gateway order/payment fields provide a limited request-like representation. They lack a general lifecycle, expiry, provider-independent request identity, allocation relation, and multi-method model. A future Payment Request object may extend this behavior; it is not required for current manual payment or Banking exposure.

## 15. Gateway readiness

Razorpay infrastructure exists for invoice payment links, billing orders, signature verification, webhook signature verification, gateway payment identifiers, and gateway-created Payment records. It is not a general settlement model.

The current code does not prove first-class gateway settlement IDs, gateway fee/tax records, aggregated settlements, split settlements, chargeback modeling, or allocation-aware provider events. Stripe, PayPal, UPI, QR, and generic provider adapters were not established as production capabilities.

## 16. Razorpay target compatibility

| Node | Status |
|---|---|
| Invoice | EXISTS |
| Payment Request/payment link | EXTENDABLE existing invoice paymentLink/order behavior |
| Verified provider event | EXISTS for current Razorpay signature/webhook paths |
| Payment | EXISTS |
| Payment Allocation | MISSING |
| Invoice balance update | EXISTS for one invoice |
| Gateway settlement | MISSING as a first-class object |
| Bank transaction | EXISTS independently through statement import |
| Reconciliation | EXISTS, but currently journal-line lineage based |

Future gateway work can reuse Accounting and Payment without making the provider an accounting authority.

## 17. UPI target compatibility

UPI request/QR/deep-link objects are absent. UTR/reference fields can be carried today through generic `reference` fields, but there is no provider-confirmed UPI event or allocation model. UPI should later produce a verified Payment or provider transaction, not directly mark an Invoice paid from browser state.

## 18. Bank-transfer target compatibility

Current support is strongest for the tail of the flow:

```text
statement import → candidate generation → explicit reconciliation match
```

Manual Invoice Payment exists separately. What is missing is deterministic linkage from bank reference/UTR to an existing Payment or creation of a verified Payment from an unmatched bank credit. Amount-only auto-matching is unsafe and must not be introduced.

## 19. Gateway settlement / fee handling

Current architecture is **NOT READY** to represent a customer payment of ₹10,000, gateway fee ₹200, GST on fee ₹36, and bank settlement ₹9,764 without future extension. Payment can record ₹10,000 and Banking can record ₹9,764, but no first-class Gateway Settlement or fee/tax allocation object prevents a future implementation from falsely matching the net bank amount directly to the gross payment.

Required later concepts are Gateway Transaction, Gateway Settlement, fee/tax components, and settlement-to-payment allocation. They must remain separate from Invoice Payment and bank reconciliation.

## 20. Auto-reconciliation readiness

Current candidate generation supports exact direction, currency, amount, date tolerance, and reference evidence. It returns confidence-like values (`exact`, `high`, `medium`) but current Match remains explicit and manual.

Future evidence classes:

- **EXACT / DETERMINISTIC:** provider payment ID, UTR, exact internal reference, exact amount/currency, compatible date, and unique target.
- **SUGGESTED:** strong reference plus compatible amount/date but not unique deterministic identity.
- **MANUAL:** ambiguous candidate set or weaker evidence.
- **UNMATCHED:** no compatible candidate.

Never auto-match by amount alone.

## 21. Commercial-document state model

| Document | Commercial state | Payment state | Accounting state | Reconciliation state |
|---|---|---|---|---|
| Invoice | draft/issued/archived/etc. | unpaid/part_paid/paid/reversed effect | posted through accounting | indirect through payment journal match |
| Vendor Bill | draft/posted/cancelled/etc. | unpaid/part_paid/paid/reversed effect | posted through accounting | indirect through vendor-payment journal match |
| PO/WO | draft/issued/deleted | not applicable in current payment path | non-accounting PO/WO lifecycle | no payment reconciliation |
| Expense | not implemented | not implemented | not implemented as direct domain | not implemented |
| Quotation | not implemented | non-posting future concept | must not post | not implemented |

Payment status and reconciliation status are distinct; Unmatch does not change document payment status.

## 22. Sales settlement target flow

```text
Invoice → Payment Request → provider/manual payment → Payment → Allocation → bank/gateway settlement → Reconciliation → paid/part-paid
```

Current: Invoice, manual Payment, current one-document balance, Razorpay-specific request behavior, accounting posting, and journal-based reconciliation exist.

Required later: general Payment Request, Payment Allocation, provider transaction/settlement, fee handling, and direct Payment ↔ bank reconciliation references.

## 23. Purchases settlement target flow

```text
PO/WO → Vendor Bill → Vendor Payment → bank debit → Reconciliation
```

Current Vendor Bill Payment and backend posting exist. PO/WO direct payment and advance allocation do not. Future Vendor Payment allocation must remain distinct from PO/WO issuance.

## 24. Expense settlement target flow

```text
Expense → approval/recognition → Payment or bank debit → allocation/settlement → reconciliation → accounting
```

This requires a direct Expense domain contract before implementation. It should reuse Payment, Bank, Reconciliation, DocumentService, and Accounting authorities rather than creating a second payment engine.

## 25. Accounting authority preservation

Accounting remains authoritative for journal validation, source-linked posting, ledger balances, payment posting, reversals, and reports. Future Payment, Allocation, Gateway Settlement, and Reconciliation features must call existing services and must not calculate or persist journals in Web, Banking, or a provider adapter.

## 26. Persistence implications

Current Payment, bank statement, bank match, reversal, refund, and accounting objects are persisted in the existing authority. Future allocation and settlement support may require schema/state additions, likely including allocation records and gateway settlement/fee records. Those are future persistence packages; no migration is justified now.

## 27. KYC / DocumentService interaction

Payment receipts, gateway evidence, bank statements, and Vendor Bill/payment documents may later become legitimate DocumentService consumers. KYC remains independent. No current payment implementation proves a payment-document registry relationship beyond general document/email/PDF capabilities.

## 28. Role / entitlement implications

Invoice and Vendor Bill payment writes use workspace/business write authorization. Invoice payment links additionally require the existing paid feature gate. Banking read/write/match/unmatch uses workspace access and write-record checks. No separate payment-allocation or gateway entitlement exists yet.

## 29. Idempotency matrix

| Operation | Current protection |
|---|---|
| Invoice Payment | Resource-key idempotency when caller supplies `idempotencyKey` |
| Vendor Bill Payment | Same resource-key pattern |
| Bank import | Fingerprint duplicate detection; not request-key idempotency |
| Bank account creation | No demonstrated idempotency key |
| Match | State guards prevent duplicate statement/internal matches; no request-key idempotency |
| Unmatch | State mutation is effectively repeat-tolerant but no formal idempotency key |
| Payment reversal | Caller-provided idempotency key is used by settlement/reversal logic |
| Gateway webhook | Provider/signature and existing record/idempotency paths; future provider-event audit still required |
| Payment Request | No general object/idempotency contract |
| Payment Allocation | Absent |

No stronger guarantee should be claimed for Banking Match or Unmatch than the state guards currently provide.

## 30. Tenant/business isolation

Payments carry `businessId` and owner scope. Invoice and Vendor Bill payment APIs resolve workspace access before store operations. Bank accounts, statement lines, matches, and summaries are business-scoped. Match validates statement line/account/business compatibility; Unmatch validates match business.

Potential future risk: any allocation or provider callback that accepts only a document/payment ID must also resolve business scope from the authoritative record before mutation. No change is made here.

## 31. Actual current object model

```text
Invoice ──1:N──> Payment ──source──> Accounting Journal / Journal Lines
   │                 │
   └── derived paidAmount/balance/paymentStatus

Vendor Bill ──1:N──> Payment ──source──> Accounting Journal / Journal Lines

Bank Account ──1:N──> Statement Line
Statement Line ──N:1──> Reconciliation Match ──sourceType/sourceId──> posted journal lineage

Payment and Bank Statement Line have no direct persisted relationship.
Payment Allocation is absent.
```

## 32. Recommended target object model

```text
Commercial Document
        ↓
Payment Request (later; provider-neutral)
        ↓
Payment (reuse/extend existing entity)
        ↓
Payment Allocation (new later concept)
        ↓
Gateway Transaction / Gateway Settlement (later where applicable)
        ↓
Bank Transaction / Statement Line
        ↓
Reconciliation Match
        ↓
Existing Accounting authority
```

Payment Allocation is required for one-to-many/many-to-one settlement and reallocation. Gateway Settlement is required for net-fee/aggregated settlement. Neither is required before the current Banking exposure candidate can be accepted as a reconciliation surface.

## 33. Page ownership target

- Sales: Invoices, Customers, collection context, future Payment Request initiation.
- Purchases: Vendors, PO/WO, Vendor Bills, Vendor Payment context.
- Banking: Bank Accounts, Transactions, Statement Import, Reconciliation, Unmatched items, future settlements.
- Accounting: Chart, Trial Balance, General Ledger, journals, accounting interpretation.
- Reports: AR/AP, collection/payment analytics, reconciliation analysis.

## 34. Page → Action → Result matrix

| Page/action | Authority | Current/future result | Terminal state |
|---|---|---|---|
| Invoice → Record Payment | Payment/accounting backend | Payment plus updated invoice balance | Stay Sales/Invoice |
| Invoice → Pay Now | Razorpay-specific current path | Provider verification then Payment | Stay Invoice; future request status |
| Invoice → Bank Transfer Instructions | Existing invoice/business bank text only | Instruction display | Stay Invoice |
| Vendor Bill → Record Payment | Vendor Payment/accounting backend | Payment plus bill balance | Stay Vendor Bill |
| Banking → Import | Bank statement authority | Imported/duplicate/error result | Stay Banking |
| Banking → Match | Reconciliation authority | Match record | Stay Banking |
| Banking → Unmatch | Reconciliation authority | Unmatched link | Stay Banking |
| Payment → Allocate | Future allocation authority | Allocation result | Stay Payment context |
| Payment → Reallocate | Future allocation authority | Updated allocation history | Stay Payment context |
| Payment → Reverse | Existing reversal authority | Reversal and effective balance | Stay payment/document context |

## 35. Auto-reconciliation safety rules

- Never amount-only auto-match.
- Never create a Payment from a fuzzy browser suggestion.
- Never mark a document paid from browser state or unverified provider callback.
- Never silently create or reverse accounting because a match changed.
- Require auditable evidence and actor attribution for manual overrides.
- Preserve match history; Unmatch must not delete accounting history.
- Keep Payment Allocation separate from bank reconciliation.
- Treat ambiguous candidates as suggestions or manual review.

## 36. Audit requirements

Current code has business audit and actor/time fields across payment, gateway, reversal, bank import, match, and unmatch paths, but future allocation/reallocation, provider events, automatic matches, manual overrides, settlements, fees, refunds, and chargebacks need explicit audit records and lineage.

## 37. Reporting impact

Current AR/AP ageing and payment reports consume document payment balances and payment records. Bank/cash and reconciliation reports consume accounting and statement/match state. Future allocation must update AR/AP through authoritative allocation state; future gateway fees must affect expense/settlement reporting without reducing gross Invoice payment; Reports must remain consumers.

## 38. Failure-scenario matrix

| Scenario | Current behavior / future requirement |
|---|---|
| Partial invoice payment | Supported; one Payment reduces balance |
| Multiple invoice payments | Supported |
| One payment for two invoices | Unsupported; future allocation |
| Overpayment | Rejected; future customer-credit policy needed |
| Vendor pays multiple bills | Unsupported as one Payment allocation; separate payments required |
| Vendor advance | Explicitly unsupported/future |
| Duplicate import | Fingerprint duplicate detection |
| Wrong match | Backend compatibility guards; manual correction via Unmatch |
| Unmatch after payment | Removes reconciliation only; payment/document unchanged |
| Gateway paid, webhook fails | Current provider flow needs retry/audit; future provider event state required |
| Net gateway settlement | Not representable safely as gross Payment plus fee settlement today |
| Bank transaction before Payment | Remains unmatched until a posted internal candidate exists |
| Payment before bank transaction | Supported; reconciliation can occur later |
| Refund/reversal after reconciliation | Existing reversal/refund changes payment effectiveness; reconciliation linkage needs future explicit policy |

## 39. Reuse / Extend / Build matrix

| Concept | Decision | Evidence/reason |
|---|---|---|
| Invoice Payment | REUSE AS-IS | Existing persisted entity and lifecycle |
| Vendor Bill Payment | REUSE AS-IS | Existing persisted entity and lifecycle |
| Payment Request | EXTEND | Invoice paymentLink/order behavior exists, but no generic object |
| Payment Allocation | BUILD | No allocation record/cardinality exists |
| Bank Account | REUSE AS-IS | Existing scoped persistence/API |
| Bank Transaction | REUSE AS-IS | Existing statement-line persistence/API |
| Statement Import | REUSE AS-IS | Normalization and fingerprinting exist |
| Match | REUSE AS-IS | Server validation and state guard exist |
| Unmatch | REUSE AS-IS | Reconciliation-only state transition exists |
| Reconciliation | EXTEND | Current journal-line lineage model works but lacks direct Payment allocation linkage |
| Gateway Transaction | EXTEND | Razorpay order/payment identifiers exist; general provider object absent |
| Gateway Settlement | BUILD later | Net/aggregated fee settlement absent |
| UPI Reference | EXTEND | Generic payment/bank reference fields exist |
| Bank Transfer Reference | EXTEND | Statement external reference and Payment reference exist |
| Refund | REUSE AS-IS | Credit/refund authority exists |
| Reversal | REUSE AS-IS | Payment reversal authority exists |
| Customer Advance | BUILD later | No unallocated customer balance model |
| Vendor Advance | BUILD later | PO payment explicitly disabled; no advance model |
| Expense Settlement | DEFER | Expense domain contract absent |

## 40. Existing 3C.9 Candidate Compatibility Review

| Candidate area | Classification | Reason/evidence |
|---|---|---|
| Banking navigation | KEEP AS-IS | Canonical Banking owner is correct |
| Bank accounts | KEEP AS-IS | Reuses existing account route and fields |
| Statement import | KEEP AS-IS | Exposes only proven manual import |
| Transaction list | KEEP AS-IS | Displays backend statement lines |
| Candidate list | KEEP AS-IS | Displays backend suggestions; no browser matching algorithm |
| Match | KEEP BUT EXTEND LATER | Correctly calls backend; current source is posted accounting/payment lineage, not allocation |
| Unmatch | KEEP AS-IS | Correctly requires backend match ID and preserves accounting/payment state |
| Success/error states | KEEP AS-IS | Backend-confirmed status and refresh behavior |
| Advanced Workflows redirect | KEEP AS-IS | Prevents duplicate operational owner |
| Tenant scope | KEEP AS-IS | Uses workspace/business options |
| Accounting interaction | KEEP AS-IS | No Web journal/posting logic |

The candidate does not incorrectly claim full commercial settlement. Its Match action is narrower than `Commercial Document → Payment → Allocation → Bank Settlement`; it reconciles an imported bank line with an existing posted source. That is a valid current Banking foundation, with allocation-aware extensions later.

## 41. 3D-BANK-01 decision

**A. 3D-BANK-01 SAFE UNCHANGED**

The existing candidate does not require a Payment/Allocation foundation first. It uses current backend reconciliation semantics and does not fabricate Payment, Allocation, or Accounting state. The future architecture must extend around it, not reinterpret current Match as allocation.

## 42. Selected next package

**COMMIT 3C.9 CANDIDATE AS-IS** is the selected next action after a separate final acceptance gate. No new payment package is selected by this architecture gate.

Payment Allocation is a later atomic package, not a prerequisite for committing the bounded Banking exposure candidate.

## 43. Allowed future boundary

Future work may commit the four existing 3C.9 candidate files after final acceptance. Later payment work may extend `state.payments` with allocation references, introduce allocation persistence, add provider-neutral Payment Request/Gateway Transaction/Settlement concepts, and add direct reconciliation-to-payment lineage—each as separately accepted packages.

## 44. Forbidden future boundary

Do not add Payment Allocation, Gateway Settlement, UPI, Expense, Quotation, Mobile, Eazy, schema migrations, new accounting authority, browser matching logic, amount-only auto-match, or provider-specific accounting as part of committing 3C.9.

## 45. Runtime verification requirements

Before final Banking acceptance, verify browser navigation, workspace scope, account loading, statement import, candidate request, exact Match request, no second financial request, Match refresh, failure state, Unmatch behavior, no Accounting/Reports redirect, and role/entitlement restrictions.

## 46. Stop conditions

Stop 3C.9 acceptance if runtime reveals that Match creates Payment or Accounting state beyond the documented backend contract, if Unmatch changes document/payment balances, if tenant scope fails, if a direct payment/allocation dependency is required by the route, or if the candidate introduces browser reconciliation authority.

## 47. Dependency graph

```text
Existing Payment + Accounting posting + Bank statement/reconciliation
                         ↓
             3D-BANK-01 candidate acceptance
                         ↓
        Payment Request / Gateway Transaction extensions
                         ↓
              Payment Allocation foundation
                         ↓
           Gateway Settlement / fee accounting
                         ↓
       Expense settlement and advanced collections
```

Payment Allocation is downstream of the current bounded Banking surface because current Match already reconciles posted payment/accounting events safely without needing cross-document allocation.

## 48. Final verdict

The existing Payment entity is real and reusable, but allocation and net gateway settlement are not implemented. Current Banking Match/Unmatch semantics are narrower than future settlement orchestration and are correctly kept separate. The uncommitted 3C.9 candidate is structurally compatible and may proceed to its own final acceptance without a payment foundation first.

**PHASE 3C.9A PAYMENT / SETTLEMENT / RECONCILIATION GATE — BANKING PACKAGE SAFE UNCHANGED**

SELECTED NEXT PACKAGE: **COMMIT 3C.9 CANDIDATE AS-IS — pending final acceptance gate**
