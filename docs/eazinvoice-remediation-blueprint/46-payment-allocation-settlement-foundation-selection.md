# EazInvoice — Phase 3C.10 Payment Allocation / Settlement Foundation Selection

## BASELINE

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD`: `4883ccc59ced135928207a11b993d4c16feb9f5d`
- `origin/main`: `4883ccc59ced135928207a11b993d4c16feb9f5d`
- No files are staged.
- The existing unrelated `android/app/build.gradle` modification is preserved.
- Existing untracked files are preserved.
- This report is the only file created by this gate.

The committed 3C.9 Banking Web Exposure package is treated as closed. This gate does not reopen it.

## CURRENT PAYMENT ENTITY

Production uses one shared persisted `state.payments` collection with related document-specific references:

- customer payment: `invoiceId`
- supplier payment: `vendorBillId` and `vendorId`
- gateway-created customer payment: the same Payment record through `recordGatewayPayment`

The Payment record contains a stable ID, `ownerUserId`, `businessId`, document reference, amount, currency, mode, reference, notes, status, gateway/provider fields, payment date, and idempotency key. It also preserves accounting source linkage through the accounting posting path.

Invoice and Vendor Bill payments are therefore a shared Payment abstraction with different document references, not completely separate payment models.

Persistence authority is the existing backend store/persistence authority. Web, Mobile, and provider adapters do not own Payment persistence.

## INVOICE PAYMENT FLOW

| Stage | Production finding |
|---|---|
| Document | Invoice, business-scoped and eligible to receive payment |
| Action | `POST /invoices/:id/payments` |
| API/service/store | Central API client → server route → `index.js` workspace authorization → `store.recordInvoicePayment` |
| Payment record | Shared `state.payments` record with `invoiceId` |
| Accounting effect | Existing `postPaymentCaptured` accounting authority posts the payment source |
| Document balance effect | `refreshInvoicePaymentStatus` derives paid amount, balance, and status from effective payments minus reversals |
| Final state | Payment persisted; invoice balance/status refreshed |
| Reversal path | Append-only payment reversal through `/payment-reversals`; accounting reversal is backend-controlled and invoice balance reopens through effective-payment calculation |

Partial and multiple Payments → one Invoice are supported. One Payment → multiple Invoices is not supported.

## VENDOR BILL PAYMENT FLOW

| Stage | Production finding |
|---|---|
| Document | Vendor Bill; drafts, deleted, cancelled, and void bills are rejected |
| Action | `POST /vendor-bills/:id/payments` |
| API/service/store | Central API client → server route → workspace authorization → `store.recordVendorBillPayment` |
| Payment record | Shared `state.payments` record with `vendorBillId` and `vendorId` |
| Accounting effect | Existing `postVendorPaymentCaptured` authority posts the vendor-payment source |
| Document balance effect | `refreshVendorBillPaymentStatus` derives effective paid amount, balance, and payable status |
| Final state | Payment persisted; Vendor Bill balance/status refreshed |
| Reversal path | Append-only vendor-payment reversal through `/vendor-payment-reversals`; accounting reversal is backend-controlled |

Partial and multiple Payments → one Vendor Bill are supported. Direct PO/WO payment recording is intentionally disabled; payables use Vendor Bills.

## PAYMENT ALLOCATION FINDINGS

No first-class Payment Allocation exists under another name. Production has direct document foreign keys and effective-payment calculations, but no allocation collection, allocation ID, applied amount, allocation status, reallocation history, or Payment → many documents relation.

Current behavior cannot safely represent:

- Payment ₹10,000 → Invoice A ₹6,000 + Invoice B ₹4,000;
- Payment ₹10,000 → Invoice A ₹6,000 + unapplied ₹4,000;
- Payment ₹5,000 → Invoice A with ₹10,000 balance.

The third case is supported as a single partial Payment against one Invoice. The first two cases require a first-class allocation model. Adding an allocation model is the smallest real architectural primitive that solves the one-payment/many-document and unapplied-balance problems without replacing the existing Payment entity.

## MULTI-DOCUMENT ALLOCATION

| Flow | Current classification | Reason |
|---|---|---|
| Customer receipt → multiple Invoices | REQUIRES ALLOCATION | Payment currently stores one `invoiceId` |
| Vendor payment → multiple Vendor Bills | REQUIRES ALLOCATION | Payment currently stores one `vendorBillId` |
| Customer receipt → Invoice plus unapplied balance | REQUIRES ALLOCATION | No unapplied/on-account allocation state exists |
| Vendor advance before a Vendor Bill | UNSAFE / NOT SUPPORTED NOW | No advance or on-account payable representation exists |

Accounting should continue to post the economic Payment through existing accounting authority. Allocation determines what document balances the Payment settles; it must not become a second journal engine.

## PARTIAL / MULTIPLE PAYMENTS

Supported today:

- multiple Payments against one Invoice;
- multiple Payments against one Vendor Bill;
- partial payment validation and balance calculation;
- overpayment prevention through existing validation;
- effective balances after reversals.

Not supported today:

- one Payment against multiple documents;
- explicit unapplied amount;
- reallocation history;
- allocation-level reversal or reapplication.

## UNAPPLIED PAYMENTS

Production cannot represent a customer receipt before an Invoice exists, a customer overpayment, or a vendor advance without attaching the Payment to a document. A future allocation model needs an explicit `UNAPPLIED` / `ON_ACCOUNT` representation, with business and party ownership, rather than a fabricated Invoice or Vendor Bill.

## PAYMENT REQUEST FINDINGS

Existing invoice `paymentLink` and Razorpay order/payment-link paths are provider-specific request transport. They are not a reusable Payment Request abstraction.

The distinction must remain:

- Payment Request: an instruction or request to pay, with request identity, expiry, target, and provider state.
- Payment: evidence that money was received or paid, with amount, currency, date, method, provenance, and accounting linkage.

Manual payment recording does not require a Payment Request. A future generic Payment Request can later target an Invoice, a customer advance, or selected payment methods. Vendor Bill disbursements may use a different outgoing-payment instruction concept and must not be forced into incoming customer collection semantics.

## RAZORPAY READINESS

| Capability | Classification | Finding |
|---|---|---|
| Razorpay order creation | IMPLEMENTED | Invoice payment order and billing order routes exist |
| Invoice payment-link creation | IMPLEMENTED / PROVIDER-SPECIFIC | Existing invoice payment-link route exists |
| Checkout | IMPLEMENTED for existing flows | Web checkout uses provider SDK where applicable |
| Signature verification | IMPLEMENTED | Order/payment verification and webhook signature checks exist |
| Provider payment ID | IMPLEMENTED | Stored as `gatewayPaymentId` |
| Provider order ID | IMPLEMENTED | Stored as `gatewayOrderId` |
| Provider link ID | PARTIAL | Existing link behavior is not a provider-neutral request model |
| Idempotency | PARTIAL / STATE-GUARDED | Payment and billing paths deduplicate selected provider identifiers and keys; no unified Payment Request contract exists |
| Amount/currency/document linkage | IMPLEMENTED for current invoice flow | Gateway-created Payment is tied to one Invoice |
| Payment creation | IMPLEMENTED | Verified gateway event calls `recordGatewayPayment` and shared Payment persistence |
| Accounting posting | IMPLEMENTED | Existing payment accounting authority posts the captured event |
| Refund support | PARTIAL | Customer/vendor refund and payment-reversal paths exist, but provider settlement/refund orchestration is not a general model |
| Gateway settlement | MISSING | No first-class settlement, settlement item, fee, tax, or settlement-to-bank model |
| Chargeback/dispute | MISSING | No production chargeback/dispute object |

Razorpay is therefore usable as a current provider path but is not a complete payment-request or settlement architecture.

## UPI READINESS

No production evidence establishes dynamic QR, UPI intent URI, provider-generated UPI request, or verified UPI callback/webhook as a general capability. Generic reference fields can carry a manually supplied UTR/reference, but a UPI link or QR would not prove payment.

Future UPI must produce verified Payment evidence through a trusted provider event or controlled manual confirmation, followed by allocation and accounting authority. Browser state must never mark an Invoice paid merely because a UPI link was opened.

## BANK TRANSFER / UTR READINESS

Manual Payments can carry a generic reference, and Banking can import statement lines and reconcile them to posted accounting source lineage. However, there is no deterministic first-class relation connecting a bank transfer UTR to a Payment, nor a safe flow that creates a Payment from an unmatched statement credit.

The missing relationship is:

`Payment ↔ external bank reference/UTR ↔ accounting source ↔ bank statement/reconciliation`

Payment Allocation must remain upstream of reconciliation. A UTR-only or amount-only match is not sufficient to create or settle a Payment automatically.

## PAYMENT EVIDENCE

Current Payment provenance can include amount, currency, date, mode, reference, notes, gateway payment ID, gateway order ID, and accounting source lineage. Reversal/refund records preserve separate provider references where supplied.

Evidence is strongest when it includes a verified provider event or exact bank reference. The current model does not provide a normalized evidence/event collection for UPI, gateway settlements, chargebacks, or aggregated deposits.

## PAYMENT STATUS MODEL

Production status is primarily a captured/recorded Payment model plus separate reversal/refund state. It does not expose a complete provider-independent lifecycle covering initiated, pending, authorized, captured, received, failed, reversed, refunded, and partially refunded as one normalized state machine.

Provider state and accounting state are not yet represented as a complete separate pair. This is a later normalization concern, not a prerequisite for the first allocation package.

## DOCUMENT BALANCE / STATUS EFFECTS

- Invoice balance and payment status are derived from effective Invoice Payments minus payment reversals.
- Vendor Bill balance and payable status are derived from effective Vendor Bill Payments minus vendor-payment reversals.
- A bank reconciliation match does not alter either document balance or payment status.
- Refunds and reversals are separate accounting-controlled events.

The existing status system should be preserved. Allocation will determine applied document amounts, after which document balance derivation can be extended without replacing current status authority.

## ACCOUNTING POSTING

Customer payment accounting is posted through `postPaymentCaptured`; vendor payment accounting is posted through `postVendorPaymentCaptured`. Existing accounting services own journal validation, source linkage, business scoping, and reversal behavior.

The target principle is confirmed:

`Allocation determines WHAT the Payment settles; existing Accounting authority determines HOW it posts.`

Allocation must not create duplicate AR/AP, bank, cash, revenue, expense, GST, or reversal journals.

## REVERSALS

Payment reversals are append-only backend records with idempotency support and accounting reversal behavior. Effective payment calculations subtract reversal amounts and reopen the related document balance.

Future allocations must preserve the original allocation history and define whether a reversal releases allocated amounts or creates an allocation-level correction. Unmatch remains unrelated to reversal.

## REFUNDS

Customer and vendor refunds are separate concepts from Payment reversal. They have independent persisted records, references, idempotency, and accounting paths. They must not be collapsed into Banking reconciliation or treated as allocation deletion.

## BANK RECONCILIATION RELATIONSHIP

Committed Banking currently links:

`Payment/accounting source → posted journal lineage → bank candidate → statement line → reconciliation match`

The reconciliation match points to posted source/journal lineage, not directly to a Payment Allocation. Future architecture should remain:

`Payment → Allocation → Accounting source → Bank transaction → Reconciliation`

not the reverse. Banking should consume accounting lineage and settlement evidence; it should not decide document allocation.

## AUTO-RECONCILIATION TARGET

Conceptual confidence hierarchy:

| Level | Evidence | Future treatment |
|---|---|---|
| A — deterministic | Verified provider payment/settlement ID, exact UTR/reference, amount, currency, business/account, unique target | Eligible for controlled automatic reconciliation |
| B — high confidence | Exact amount plus compatible date, document/payment reference, counterparty, and unique target | Suggest first; automatic only under explicit policy |
| C — suggested | Amount/date/counterparty similarity | Suggest only |
| D — ambiguous | Amount-only or non-unique similarity | Never automatic; require manual match |

Amount-only equality must never create authoritative Payment, Allocation, or reconciliation state.

## GATEWAY SETTLEMENT

For a ₹10,000 customer Payment with ₹200 gateway fee and ₹36 GST on the fee, followed by a ₹9,764 bank deposit, the current model is insufficient. It can record the gross Payment and a bank statement amount, but it cannot represent the causal settlement chain without risking a false gross-to-net match.

A future Settlement model must represent gross amount, fees, taxes, net amount, provider settlement identity, settlement date, destination account, and linked settlement items. The bank deposit must reconcile to net settlement, not directly to the gross Invoice Payment.

## AGGREGATED SETTLEMENT

The future model must support:

`many Payments → many Settlement Items → one Settlement → one or more bank statement lines`

This is required for gateway batches such as ₹10,000 + ₹5,000 + ₹7,000 producing one net deposit. It is not part of the selected allocation package.

## GATEWAY FEES / TAX

Gateway fee and fee-tax components belong to Settlement/Settlement Item accounting inputs, with final journal treatment owned by Accounting. They should not be hidden inside gross Payment amount or treated as an Invoice discount.

## CHARGEBACKS

No first-class chargeback/dispute model exists. Chargebacks are future provider-event and accounting-correction work. They should preserve original Payment and allocation history, with a controlled reversal/adjustment relationship rather than deleting the Payment or Settlement.

## CASH / CHEQUE COMPATIBILITY

The target architecture must keep manual cash, cheque, and bank-transfer Payments valid without requiring a gateway or Payment Request. Payment Allocation must be method-neutral and must not assume every Payment has a provider ID.

## CURRENCY

Payment records carry currency and current validation is document-oriented. No FX accounting should be introduced by the next package. The future model should leave room for document currency, payment currency, and settlement currency, while explicitly not claiming multi-currency accounting readiness.

## TENANT / BUSINESS ISOLATION

Existing Payment, Vendor Bill, Invoice, bank account, statement line, match, reversal, and refund paths enforce business/workspace scope. Future Allocation must resolve authoritative document and Payment business ownership before mutation and reject cross-business allocation, even when IDs are supplied by a caller.

Provider ownership must likewise be scoped through the authoritative business and Payment Request/Payment records; browser-provided provider identifiers are not sufficient authority.

## IDEMPOTENCY

| Operation | Current classification |
|---|---|
| Invoice Payment creation | REQUEST-KEY / STATE-GUARDED where `idempotencyKey` is supplied |
| Vendor Bill Payment creation | REQUEST-KEY / STATE-GUARDED where `idempotencyKey` is supplied |
| Gateway Payment callback | PROVIDER-ID / STATE-GUARDED through provider order/payment lookup and shared Payment recording |
| Razorpay order | PROVIDER/ORDER STATE-GUARDED for existing flow |
| Refund | REQUEST-KEY IDEMPOTENT where supplied |
| Payment reversal | REQUEST-KEY IDEMPOTENT where supplied |
| Bank reconciliation match | DUPLICATE-PROTECTED and STATE-GUARDED |
| Bank unmatch | STATE-GUARDED backend transition |
| Generic Payment Request | UNSUPPORTED as a unified contract |
| Payment Allocation | ABSENT; future package must define request-key and uniqueness rules |
| Gateway Settlement import | ABSENT; future package must define provider settlement deduplication |

The future Allocation API must not treat a caller retry as a new allocation. It needs a business-scoped idempotency key and a uniqueness rule preventing applied amount from exceeding Payment or document available balance.

## PROPOSED DOMAIN MODEL

| Entity | Classification | Decision |
|---|---|---|
| Payment | EXISTING — REUSE | Preserve shared `state.payments`; extend only where allocation references require it |
| Payment Allocation | NEW — REQUIRED | Needed for one Payment → many documents, unapplied amounts, and allocation history |
| Payment Request | NEW — LATER | Provider-neutral request lifecycle is useful but not required before allocation persistence |
| Settlement | NEW — LATER | Required for gateway net settlement, batching, split deposits, fees, and taxes |
| Settlement Item | NEW — LATER | Required to link many Payments to one Settlement and permit split settlement |
| Refund | EXISTING — REUSE / EXTEND | Existing customer/vendor refund paths remain separate and may later gain provider settlement linkage |
| Reversal | EXISTING — REUSE / EXTEND | Existing payment reversal paths remain append-only and accounting-controlled |

## TARGET RELATIONSHIPS

```text
Invoice or Vendor Bill
        ↓
Payment Request (future, optional)
        ↓
Payment (existing shared primitive)
        ↓
Payment Allocation (selected next foundation)
        ↓
Accounting source / posting (existing authority)
        ↓
Settlement Item → Settlement (future gateway/bank settlement)
        ↓
Bank statement line
        ↓
Reconciliation (existing Banking authority)
```

For manual cash, cheque, and bank transfer, Payment Request may be absent. For a future gateway, Payment Request and provider event produce verified Payment evidence before Allocation. Allocation remains upstream of accounting and reconciliation.

## SOURCE OF TRUTH MATRIX

| Concept | Current source of truth | Target source of truth | Change required? | Authority owner |
|---|---|---|---|---|
| Invoice balance | Invoice + effective Payments | Invoice + effective Payments + allocations | Later extension | Sales/Payment backend |
| Vendor Bill balance | Vendor Bill + effective Payments | Vendor Bill + effective Payments + allocations | Later extension | Purchases/Payment backend |
| Payment | `state.payments` | Existing Payment, extended compatibly | Selected package must preserve | Payment backend |
| Allocation | Absent | New allocation persistence/API | Yes | Payment backend |
| Payment Request | Provider-specific invoice link/order | Future provider-neutral request object | Later | Sales/Payment backend |
| Payment status | Payment plus reversal/refund state | Payment/provider/accounting state separation | Later normalization | Payment backend + Accounting |
| Accounting posting | Accounting services/journal source | Same authority | No replacement | Accounting |
| Bank statement | Banking persistence | Same authority | No replacement | Banking |
| Settlement | Absent | Future Settlement/Settlement Item | Later | Settlement backend + Accounting |
| Reconciliation | Banking match against posted lineage | Same Banking authority, consuming settlement lineage | No duplication | Banking |
| Refund | Existing refund records and accounting paths | Existing records plus provider linkage later | Later extension | Payment backend + Accounting |
| Reversal | Existing append-only reversal records | Existing records plus allocation release semantics | Later extension | Payment backend + Accounting |

## LIFECYCLE MATRIX

| Concept | Minimum lifecycle |
|---|---|
| Payment | recorded/captured → effective → reversed/refunded as separate append-only events |
| Payment Allocation | proposed/created → active → reduced/released/reallocated through append-only or audited transitions |
| Payment Request | created → pending/expired/cancelled → provider-confirmed or failed; not itself a Payment |
| Settlement | imported/created → verified → posted/linked → reconciled; fee/tax and split/aggregate items remain traceable |

The selected package should implement only the Allocation lifecycle required for valid creation, query, and controlled release/reallocation semantics. It should not invent provider or settlement states.

## PAGE / FLOW OWNERSHIP

- Sales → Invoices owns customer collection initiation and future Payment Request entry.
- Purchases → Vendor Bills owns supplier Payment context.
- Banking owns bank accounts, statements, settlements when later exposed, and reconciliation.
- Accounting owns accounting consequences and ledger/reporting inputs.
- Reports remains analytics-only.

No Web page is selected or implemented by this gate. Future Web flows must call the central Payment/Allocation API and must not calculate allocation or accounting in the browser.

## MOBILE / EAZY IMPACT

Mobile and Eazy should consume the same backend Payment and Allocation authority. They must not create local allocation engines or divergent payment status calculations. No Mobile or Eazy work is required for the selected package.

## EXPENSE IMPACT

Expense remains blocked/unimplemented. Future Expense can create an accounting source and consume Payment/Allocation for settlement, but this package must not assume Expense exists or build Expense behavior.

## QUOTATION IMPACT

Quotation remains blocked and non-posting. A future quotation may later become an Invoice before payment collection. This package must not create Payment Requests for quotations by default or make quotation payment behavior appear implemented.

## DOCUMENTSERVICE IMPACT

No new document store is required. Future gateway evidence, settlement reports, bank files, receipts, and UTR attachments should consume the existing DocumentService and registry-backed metadata authority. The selected Allocation package should store references/metadata, not duplicate binary storage.

## SECURITY

Current production controls include authenticated routes, workspace/business scope, provider signature verification for existing Razorpay paths, and backend-controlled payment/reconciliation mutations. Future Allocation must add:

- authoritative Payment and document lookup before mutation;
- business-scoped idempotency;
- permission checks for allocation/reallocation/release;
- audit actor/time metadata;
- no browser or Mobile authority over amounts, balances, or accounting;
- safe treatment of provider and bank references without exposing secrets.

Refunds, reversals, and future provider callbacks must remain separate permissioned mutations.

## FAILURE / RETRY MODEL

- Payment Request creation: retry by request identity; must not create a Payment.
- Gateway callback: verify signature, deduplicate provider event/payment ID, then record Payment once.
- Payment recording: idempotent request key and existing validation.
- Allocation: idempotent allocation command; reject stale or over-applied balance; retry returns the same result.
- Accounting posting: existing accounting idempotency remains authoritative.
- Settlement import: future provider settlement identity and file fingerprint must deduplicate imports.
- Bank reconciliation: existing exact-candidate and duplicate-match guards remain authoritative.

The selected package must not add an event/outbox system or silently retry accounting.

## TRANSACTION BOUNDARIES

Existing persistence and accounting functions are sufficient for a first Allocation persistence/API package if the allocation write is atomic with its balance validation and state persistence. The package must not partially persist an allocation after a failed validation.

The later Payment → Allocation → accounting orchestration may expose a genuine atomicity requirement because allocation and accounting must not diverge. That is a later implementation design issue; this selection gate does not add infrastructure or claim that future cross-service atomicity is solved.

## HISTORICAL DATA COMPATIBILITY

Historical Payments have direct `invoiceId` or `vendorBillId` links and can remain readable as legacy single-document applications. No migration is justified in the selected package.

Future Allocation can treat existing direct links as legacy allocation semantics or create explicit allocations only for new/converted records under a controlled migration policy. Historical records must not be silently rewritten.

## PACKAGE CANDIDATES

| Candidate | Classification | Assessment |
|---|---|---|
| PAY-BASE-01 — Payment Allocation Contract Only | CONDITIONAL | Useful as a design contract, but insufficient by itself to represent or query allocation state and therefore does not solve the prerequisite |
| PAY-BASE-02 — Payment Allocation Persistence + API | READY | Smallest usable foundation for one Payment → many documents, unapplied balances, business scope, idempotency, and future accounting integration |
| PAY-REQ-01 — Generic Payment Request | DEFER | Valuable provider-neutral request layer, but it would still have nowhere to allocate a resulting Payment and is not required for manual allocation |
| PAY-SET-01 — Gateway Settlement Model | BLOCKED | Requires a stable allocation/payment evidence model and provider settlement semantics first |
| PAY-REF-01 — Payment/Refund/Reversal normalization | DEFER | Existing reversal/refund authority is usable; normalization is not the immediate architectural prerequisite |
| Alternative gateway/UPI package | DEFER | Provider expansion before allocation would recreate document-specific payment logic |

## SELECTED NEXT PACKAGE

**PAY-BASE-02 — Payment Allocation Persistence + API**

This is the single selected next package.

It is smaller and safer than implementing Payment Request or Settlement first, but materially more useful than a contract-only document. It introduces the missing authority required to express applied, unapplied, multi-document, and future reallocation semantics while preserving the current Payment entity and accounting authority.

## IMPLEMENTATION BOUNDARY

### Objective

Add a business-scoped, idempotent Payment Allocation persistence/API foundation that can apply an existing Payment amount to one or more eligible Invoice or Vendor Bill documents without replacing historical direct Payment links.

### Allowed file types / areas

- backend domain/store/persistence files;
- central API/index and server route files;
- focused allocation tests;
- one new implementation report or package documentation if required by the repository process.

### Forbidden areas

- Web, Mobile, or Eazy allocation engines;
- Razorpay/UPI/QR/gateway UI;
- gateway Settlement or fee/tax implementation;
- new Banking reconciliation logic;
- direct journal creation outside existing Accounting authority;
- Expense or Quotation implementation;
- historical data migration;
- changes to committed Banking behavior;
- changes to Report 45 or earlier architecture documents.

### Expected domain changes

- new allocation records with stable ID;
- Payment ID and document ID/type;
- applied amount and currency;
- business/owner scope;
- status/history sufficient to prevent silent deletion;
- controlled unapplied remainder calculation;
- allocation idempotency key and audit metadata.

### Expected API changes

- create/list allocation operations scoped by business and Payment/document;
- controlled release/reallocation contract if required by the chosen lifecycle;
- no API that creates a Payment implicitly from a bank line or browser action.

### Expected persistence changes

- allocation persistence in the existing authority;
- atomic balance validation and write;
- uniqueness/idempotency protection;
- no mandatory rewrite of historical Payment records.

### Accounting effect

None directly in the foundation package unless existing accounting authority requires a narrowly scoped integration hook. Allocation must not post duplicate journals.

### Banking effect

None. Banking continues to reconcile posted accounting/source lineage. No new Match/Unmatch semantics.

### Web effect

None required. No page or button implementation.

### Mobile effect

None required. Mobile remains a consumer only.

### Eazy effect

None required. Eazy remains a consumer only.

### Migration requirement

No migration in the first foundation package. Historical direct document links remain compatible.

### Test strategy

- one Payment to one document;
- one Payment to multiple documents;
- partial allocation;
- unapplied remainder;
- multiple Payments to one document;
- allocation over Payment amount rejected;
- allocation over document balance rejected;
- cross-business Payment/document rejected;
- currency mismatch rejected under current rules;
- idempotent retry returns the original allocation;
- reversal/release semantics preserve history;
- no journal duplication;
- existing Invoice/Vendor Bill payment and Banking suites remain green.

### Stop conditions

Stop and return for architectural review if implementation requires:

- rewriting the shared Payment model rather than extending it;
- browser-side balance or accounting authority;
- direct Banking → Allocation mutation;
- a new accounting engine;
- historical migration to make the basic package work;
- unresolved cross-business allocation paths;
- non-idempotent retry behavior.

## ACCEPTANCE CONDITIONS

The future PAY-BASE-02 implementation is acceptable only if:

1. Payment remains the shared existing primitive for Invoice and Vendor Bill flows.
2. Allocation is persisted by the backend authority, not Web, Mobile, Eazy, or Banking.
3. Every allocation resolves Payment and target document ownership from authoritative records.
4. Cross-business and cross-owner allocation is rejected.
5. Allocation amount cannot exceed Payment unapplied amount or document available balance.
6. Partial payments and multiple Payments → one document remain valid.
7. One Payment → multiple documents is represented without duplicating Payment records.
8. Unapplied/on-account remainder is explicit and cannot be hidden in a fake document.
9. Allocation creation is idempotent and safe to retry.
10. Currency behavior matches current document/Payment rules and does not claim FX accounting.
11. Existing accounting posting remains the only journal authority.
12. Existing reversal/refund paths remain append-only and auditable.
13. Releasing or reallocating an allocation cannot silently delete financial history.
14. Banking Match/Unmatch remains reconciliation-only.
15. No gateway, UPI, bank-transfer, settlement, fee, tax, or chargeback behavior is implied as implemented.
16. Existing historical direct Payment links remain readable.
17. No browser-side allocation or accounting calculation is introduced.
18. Focused and relevant regression tests pass.

## STOP CONDITIONS

The architecture gate would become a contradiction if production evidence showed that Invoice and Vendor Bill payments were separate incompatible entities, that current accounting depended on direct document Payment IDs in a way Allocation could not preserve, or that Banking Match already owned document settlement. The inspected production code shows none of those contradictions.

The next implementation must nevertheless stop if it attempts to combine Payment Allocation with Payment Request, Gateway Settlement, or Banking reconciliation in the same atomic package.

## GIT STATE

- `HEAD` and `origin/main` are identical at `4883ccc59ced135928207a11b993d4c16feb9f5d`.
- `android/app/build.gradle` remains an unrelated pre-existing modification.
- Report 45 remains unmodified and uncommitted.
- No files are staged.
- This gate creates only this new report.
- No production code, tests, existing reports, staging area, commit, or remote state was modified.

## FINAL VERDICT

**PHASE 3C.10 PAYMENT ALLOCATION / SETTLEMENT FOUNDATION GATE — ONE PACKAGE SELECTED**

Selected package: **PAY-BASE-02 — Payment Allocation Persistence + API**.

