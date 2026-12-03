# EazInvoice Phase 3C.31 — ACCT-AR-OUTSTANDING-01

## Canonical Credit-Adjusted Invoice Outstanding Readiness Gate

**Mode:** Read-only architecture and selection gate  
**Baseline:** `2170828d4977a17ef1c47f48b9fc6d96cee8a165`  
**Repository:** `C:\Users\Jess\Documents\eazinvoice`  
**Result:** `READINESS BLOCKED — CANONICAL CREDIT-ADJUSTED OUTSTANDING AUTHORITY REQUIRED`

## Scope and operating rules

This gate inspected the committed application architecture and existing tests. It did not modify production code, tests, migrations, or prior reports. No files were staged, committed, or pushed. Report 80, Report 79, and Report 75 were left untouched.

The question was whether the existing Invoice outstanding authority is safe for remaining-balance PaymentRequest creation and, independently, for Payment Allocation and PAY-ATOMIC capacity validation when Credit Notes exist.

## Authority inventory

| Concern | Current authority | Finding |
| --- | --- | --- |
| Invoice operational balance | `Invoice.balanceAmount`, refreshed through `calculatePaymentState` | Persisted/projection value; it reflects the current payment projection but is not Credit Note-adjusted. |
| Effective Invoice payments | `effectiveInvoicePayments` | Correctly combines legacy direct Invoice payments, active allocations, and reversal effects, but does not make posted Credit Notes part of the resulting balance. |
| Generic document outstanding | `documentOutstandingMinor` | Reads `Invoice.balanceAmount` or `total`; this is a second operational consumer of the incomplete authority. |
| PaymentRequest reservation | `createPaymentRequestLocal` and active reservation calculation | Uses the incomplete Invoice outstanding amount, then applies reservation capacity. |
| Allocation capacity | `createPaymentAllocationLocal` | Uses `calculatePaymentState(...).balanceAmount`, also without posted Credit Notes. |
| PAY-ATOMIC capacity | Atomic completion path | Repeats the same payment-derived balance calculation and can therefore accept more than true A/R capacity. |
| Accounting A/R | Governed journals, principally account `1100` | Ledger authority correctly records Credit Note reduction of A/R, but it is not currently the operational source-document capacity authority. |
| Receivables reporting | `buildReceivablesReport` | Derives outstanding from total, effective payments, Credit Notes, refunds, and customer credit. This is closer to the economic truth but is a reporting derivation, not the shared mutation authority. |

The architecture therefore has a material split: the ledger and receivables report know about Credit Notes, while operational collection and allocation paths do not.

## Current Invoice balance authority

Invoice creation and subsequent refreshes calculate payment status from the Invoice total and effective captured payments. Direct legacy Invoice-bound Payments reduce the projection. Receipt-first Payments do not reduce an Invoice until an active Payment Allocation exists. Reversed payments and allocations are excluded or offset according to the existing effective-payment rules.

Posted Credit Notes are not included in that projection. `documentOutstandingMinor` then consumes the persisted `balanceAmount`/`total`, so the value used to reserve collection capacity can remain higher than the receivable that Accounting says is owed.

This makes `Invoice.balanceAmount` a compatibility projection rather than a safe canonical A/R capacity authority. Its status fields are also projections and cannot independently establish collectibility for cancelled, void, deleted, or otherwise ineligible documents.

## Credit Note authority

`createSalesCreditNote` creates the Credit Note and `postSalesCreditNotePosted` posts a journal crediting Accounts Receivable. The posted Credit Note is discoverable through Store helpers such as `postedCreditNotesForInvoice` and `postedCreditMinorForInvoice`, but those helpers are not incorporated into the Invoice balance used by PaymentRequest, Allocation, or PAY-ATOMIC.

A direct read-only reproduction confirmed the mismatch:

```text
Invoice total:          ₹10,000
Posted Credit Note:      ₹1,000
Store Invoice balance:  ₹10,000
True collectible A/R:    ₹9,000
```

The Accounting entry is therefore not merely a display concern. It establishes an economic reduction that the operational capacity checks currently omit.

## Payment, Allocation, and legacy Payment authority

The current payment model remains compatible with the committed Payment Allocation foundation:

- A legacy Invoice-bound Payment directly reduces the Invoice payment projection.
- A receipt-first/unbound Payment is a canonical captured receipt and initially remains unapplied.
- An active Payment Allocation transfers the receipt’s value to the target document and is the operational event that reduces that document’s receivable projection.
- Reversed allocations, payment reversals, and refunds follow the previously established accounting and effective-payment rules.

The problem is not the distinction between legacy and receipt-first Payments. The problem is that the target Invoice capacity checked by Allocation and PAY-ATOMIC is derived without the posted Credit Note component.

For example, with a ₹10,000 Invoice and a posted ₹2,000 Credit Note, the true remaining A/R is ₹8,000. A ₹9,000 captured receipt can currently pass an Allocation/PAY-ATOMIC outstanding check that still sees ₹10,000. That is a genuine over-allocation defect, not merely a future PaymentRequest concern.

## Accounting relationship

The existing receipt-first model is structurally sound:

```text
Receipt:    Dr 1110 / Cr 2110 Customer Advance
Allocation: Dr 2110 / Cr 1100 Accounts Receivable
Credit Note:                Cr 1100 Accounts Receivable
```

The canonical operational outstanding authority must agree with these governed journals. It must not infer capacity from a raw payment field or copy a reporting formula without preserving the existing reversal, refund, customer-credit, and lineage semantics.

## Reporting relationship

`buildReceivablesReport` already derives net position using invoice total, effective payments, posted Credit Notes, processed refunds, and customer credit. It can report the expected ₹9,000 outstanding for a ₹10,000 Invoice with a ₹1,000 Credit Note.

That is useful evidence, but reporting must not become a second mutation authority. The future canonical helper should be shared by operational consumers and reporting should either call that helper or remain an explicitly equivalent read-only projection with tests proving equivalence.

## Canonical outstanding model

The selected architectural direction is one governed Invoice receivable-capacity derivation, reused by every collection and allocation boundary:

```text
true outstanding A/R capacity
  = Invoice face amount
  - effective legacy direct Invoice payments
  - active allocations to the Invoice
  - posted applicable Credit Notes
  + governed reversals/refunds that restore receivable capacity
```

The result is zero-floored for collectible capacity. Customer credit is a separate derived outcome when effective value exceeds the receivable; it must not be represented as a negative collectible balance.

The formula must reuse existing governed helpers for payment effectiveness, allocation reversal, Credit Note applicability, refunds, and document eligibility. A new helper must not silently change historical Payment or refund semantics.

## Persisted versus derived decision

The recommended authority is a derived canonical value calculated inside the existing authoritative mutation boundary. A cached or persisted projection may remain for compatibility and performance, but it cannot be an independent source of truth. If it is maintained, every writer and every authoritative reload must derive or validate it through the same helper.

This avoids a second persistence authority and avoids a destructive data rewrite. Existing `Invoice.balanceAmount` values should be treated as legacy projections until the new authority is adopted and verified.

## Credit Note capacity and ordering

The combined capacity must be order-independent. For a ₹10,000 Invoice, an ₹8,000 allocation followed by a ₹5,000 Credit Note, or the same events in the opposite order, the final collectible capacity must be ₹0 and the excess must follow the existing customer-credit rules. It must never be possible to allocate ₹8,000 after a ₹5,000 Credit Note merely because the persisted balance still says ₹10,000.

The current operational paths do not enforce this invariant. Reporting does, which proves the economic rule exists conceptually but is not shared by the mutation authorities.

## Reversals and refunds

The canonical helper must use effective events, not raw historical totals:

- reversed allocations must restore allocation capacity;
- reversed legacy payments must restore payment capacity according to the existing payment lifecycle;
- a refunded receipt must not become allocatable again unless the governed refund semantics explicitly restore a receivable;
- Credit Note refunds/customer-credit settlement must preserve the existing Accounting meaning and must not be treated as a generic reversal of the original Credit Note.

Operational outstanding and the A/R ledger must continue to tell the same economic story after allocation, reversal, and refund sequences.

## Customer, business, workspace, and currency scope

The future authority must validate the Invoice’s business/workspace/tenant lineage against every Payment, Allocation, and Credit Note considered. Cross-customer and cross-business records must never contribute to one another’s outstanding capacity.

The derivation must also preserve the existing currency boundary. Amounts must be compared in the Invoice’s currency and minor-unit representation; no implicit cross-currency aggregation is acceptable. A payment in another currency requires an existing governed conversion/settlement rule or must be rejected.

## Concurrency

The helper itself is read/derivation logic, but its use for reservation, allocation, and atomic provider completion must occur inside the existing authoritative PostgreSQL mutation boundary. That boundary provides authoritative reload, advisory locking/row locking, and CAS/version protection.

No process-local JavaScript mutex is an adequate substitute. Live multi-process PostgreSQL execution remains environment-dependent and was not claimed as verified by this gate; the structural requirement is that all competing capacity writers reload and validate the same authoritative state in one transaction.

## PaymentRequest impact

PAY-REQ-03 and remaining-balance reissue are blocked until the canonical helper exists. Otherwise a new request can be issued for an amount already removed by a Credit Note, or active reservations can be measured against an overstated capacity.

The original PaymentRequest must remain immutable/terminal after completion. A later request may be created only for the newly derived outstanding amount, with the existing reservation and request-lifecycle rules applied to that amount.

## PAY-ATOMIC impact

PAY-ATOMIC is also blocked for any further collection behavior that relies on the current capacity calculation. Its provider-evidence, canonical Payment, receipt accounting, Allocation, Invoice effect, and PaymentRequest completion composition is otherwise the right transaction shape, but its allocation validation currently uses a payment-derived balance that omits posted Credit Notes.

A captured ₹9,000 payment must not be allowed to allocate to a ₹10,000 Invoice after a posted ₹2,000 Credit Note. Captured money must remain preserved as a real receipt/customer advance or customer-credit outcome when it cannot be safely applied.

## Payment Allocation impact

`createPaymentAllocationLocal` has the same material defect independently of PaymentRequest. It checks target outstanding from `calculatePaymentState(...).balanceAmount` and `effectiveInvoicePayments`, but not posted Credit Notes. Therefore the allocation route can over-allocate against true A/R even without a PaymentRequest.

This confirms that ACCT-AR-OUTSTANDING is a financial-correctness prerequisite for Allocation, PAY-ATOMIC, and PaymentRequest—not merely a UI or link-reissue prerequisite.

## Ageing and reporting impact

Receivables reporting already includes Credit Notes and therefore can disagree with operational allocation and collection capacity. Ageing and A/R views must use the canonical authority or an explicitly equivalent derivation. A report showing ₹9,000 outstanding while an allocation API accepts ₹10,000 is an unacceptable cross-layer contradiction.

## Historical compatibility

Existing direct Invoice-bound Payments, legacy completed PaymentRequests, prior allocations, Credit Notes, reversals, refunds, and existing `balanceAmount` projections must remain readable. The correction should add a governed authority and adopt it at capacity boundaries; it should not reinterpret old Payments as allocations or double-count them.

Legacy persisted `balanceAmount` should not be trusted as the only authority after adoption. Compatibility reads may use it where the new helper has not yet been wired, but no financial mutation boundary may rely on the unadjusted value.

## Failure matrix

| Scenario | Current result | Required result |
| --- | --- | --- |
| ₹10,000 Invoice, ₹1,000 posted Credit Note | Store balance can remain ₹10,000 | Canonical capacity ₹9,000 |
| ₹10,000 Invoice, ₹2,000 Credit Note, ₹9,000 allocation | Allocation/PAY-ATOMIC can currently accept it | Reject excess; preserve receipt as unapplied/customer advance or customer credit |
| Credit Note before or after allocation | Operational capacity can differ by event order | Same final economic result |
| Two PaymentRequests after Credit Note | Reservation can use overstated capacity | Reserve only against canonical remaining capacity |
| Reversed allocation | Existing effective payment rules restore capacity | Canonical helper reflects restoration and matching accounting |
| Refunded/reversed receipt | Raw subtraction must not make money allocatable | Use governed effective-refund/reversal semantics |
| Cross-customer Credit Note/Payment/Allocation | Must not contribute across lineage | Reject lineage mismatch |
| Report versus allocation API | Report can show lower A/R than API accepts | Both consume one authority |

## Required invariants

1. Collectible Invoice capacity is never greater than Accounting-supported A/R after posted applicable Credit Notes.
2. Collectible capacity is never negative; excess effective value is customer credit/unapplied value under governed rules.
3. Credit Note and allocation event order does not change final economic capacity.
4. Legacy direct Payments and receipt-first allocations are counted exactly once.
5. Reversals and refunds alter both operational capacity and the corresponding accounting meaning.
6. PaymentRequest reservation, Payment Allocation, and PAY-ATOMIC use the same canonical capacity inside the authoritative transaction.
7. Tenant, business, workspace, customer, and currency lineage is enforced at the authority boundary.
8. A stale ordinary writer cannot overwrite a newer Credit Note, allocation, or payment mutation.

## Architectural blockers

The current blocker is the absence of one shared, Credit Note-adjusted Invoice outstanding/receivable-capacity authority. The defect is material because both direct Allocation and PAY-ATOMIC can over-allocate true A/R, independently of remaining-balance PaymentRequest reissue.

No evidence requires redesigning Payment, Payment Allocation, Customer Advance, or the existing PostgreSQL transaction primitive. The required correction is adoption of a canonical receivable-capacity derivation at all affected mutation boundaries.

## Selected next package

**`ACCT-AR-OUTSTANDING-01A — Canonical Invoice Outstanding / Receivable Capacity Authority`**

This is selected as the smallest safe implementation boundary. It must be implemented and independently accepted before PAY-REQ-03A or any further public collection flow.

## Allowed implementation boundary

The future implementation package may include:

- one canonical Store/domain receivable-capacity helper and focused lineage/eligibility validation;
- adoption by PaymentRequest reservation/creation;
- adoption by Payment Allocation validation;
- adoption by PAY-ATOMIC validation;
- reconciliation of Invoice projection/reporting consumers with that helper;
- focused regression tests for Credit Notes, allocations, reservations, reversals, refunds, lineage, and event ordering;
- a completion report documenting the migration/compatibility rule.

It must preserve the existing authoritative PostgreSQL transaction boundary and accounting services.

## Forbidden scope

This gate does not authorize implementation of PAY-REQ-03A, remaining-balance UI, Pay Now, Razorpay/UPI gateway work, QR generation, new settlement/reconciliation behavior, new chart-of-accounts design, or a second receipt/payment store. It also does not authorize staging, committing, pushing, or modifying earlier reports.

## Verification performed

The following existing checks passed without adding or modifying tests:

- Payment/Allocation/Customer Advance/Provider/PaymentRequest/PAY-ATOMIC combined subset: **64/64 passed**;
- `tests/api.test.js` within the combined run: **170/170 passed**;
- `npm run lint`;
- `npm run build`;
- `npm run db:verify-reports`;
- `git diff --check`.

These passing tests do not close the Credit Note authority gap because no existing test asserts that PaymentRequest creation, Allocation, and PAY-ATOMIC reject amounts above Credit Note-adjusted A/R.

## Live PostgreSQL and environmental limitations

The repository inspection established the required structural PostgreSQL mutation boundary, but live multi-process PostgreSQL concurrency was not available for this gate. That limitation is not the reason for the readiness block; the block is a deterministic source-level authority mismatch reproduced locally.

## Files changed

Exactly one new file was created by this gate:

- `docs/eazinvoice-remediation-blueprint/81-acct-ar-outstanding-canonical-credit-adjusted-invoice-outstanding-readiness-gate.md`

No production or test files were changed. Report 80, Report 79, and Report 75 remain untouched.

## Staging / commit / push

**NONE.**

## Final verdict

**PHASE 3C.31 — READINESS BLOCKED — CANONICAL CREDIT-ADJUSTED OUTSTANDING AUTHORITY REQUIRED**

The next safe move is to implement and then independently acceptance-test `ACCT-AR-OUTSTANDING-01A`. Only after that authority is verified should the project return to remaining-balance PaymentRequest reissue or broader Pay Now flow work.
