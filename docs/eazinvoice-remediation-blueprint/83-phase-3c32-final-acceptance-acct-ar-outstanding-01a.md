# EazInvoice Phase 3.32 Final Acceptance — ACCT-AR-OUTSTANDING-01A

**Mode:** Read-only independent adversarial acceptance  
**Baseline:** `2170828d4977a17ef1c47f48b9fc6d96cee8a165`  
**Branch:** `main`  
**Result:** `CORRECTION REQUIRED — LEGACY INVOICE PAYMENT CAPACITY BYPASS`

## Diff boundary

The staged index is empty and `HEAD == origin/main` at the expected baseline. The intended 3C.32 candidate is:

- `apps/api/src/store.js`;
- `tests/payment-allocation.test.js`;
- `tests/payment-atomic.test.js`;
- Report 82.

The actual working tree also contains pre-existing Android changes and unrelated/untracked workspace artifacts. No Android file, Report 75, Report 79, Report 80, or Report 81 was modified by this gate. No file was changed by the acceptance work.

## Canonical outstanding authority

**PASS for the implemented consumers.** `invoiceOutstandingMinor(invoice)` is a genuine Store-level derived authority. It uses authoritative state, effective direct Payments/active Allocations, applicable posted Credit Notes, governed refund restoration, and a zero floor. `documentOutstandingMinor("INVOICE", invoice)` delegates to it.

PaymentRequest creation, Payment Allocation, and PAY-ATOMIC use this authority. Posted Credit Notes refresh the Invoice projection, and Credit Note currency is checked against the source Invoice.

The authority is not yet repository-wide: legacy direct Invoice Payment and legacy collection paths still use older `calculatePaymentState`/`balanceAmount` capacity decisions.

## Core ₹10,000 − ₹2,000 Credit Note

**PASS.** Independent reproduction returned:

```text
canonical/projection outstanding: ₹8,000
```

Receivables reporting also incorporates the ₹2,000 Credit Note. No negative or duplicate Credit Note adjustment was observed in the covered paths.

## Direct Allocation capacity

**PASS.** A receipt-first Payment with capacity of at least ₹9,000 could not allocate ₹9,000 to the ₹8,000 canonical Invoice capacity. The operation failed before creating the invalid Allocation or its receipt-first allocation journal. A valid ₹8,000 Allocation left ₹1,000 unapplied.

## PAY-ATOMIC Credit Note-adjusted capacity

**PASS.** A verified captured ₹9,000 provider Payment against the ₹10,000 Invoice with a ₹2,000 Credit Note produced:

```text
Payment:              ₹9,000
Allocation:           ₹8,000
Customer Advance:     ₹1,000
Invoice outstanding:  ₹0
```

The receipt-first journal and allocation journal remained separate and idempotent; no duplicate revenue or cash effect was introduced.

## Exact and partial payment

**PASS structurally and in the exercised tests.** The canonical path supports an exact ₹8,000 captured Payment with an ₹8,000 Allocation and no remaining advance, and a ₹4,000 captured Payment with ₹4,000 outstanding after a ₹2,000 Credit Note. PaymentRequest completion remains provider-evidence governed.

## Zero-allocation receipt

**PASS.** A receipt-first ₹12,000 Payment without an Allocation does not reduce a ₹10,000 Invoice. It remains Customer Advance/unapplied value.

## Order independence

**PASS for canonical Allocation/Projection paths.** Credit Note then Allocation and Allocation then Credit Note both derive the same final capacity. The projection refresh after posting a Credit Note prevents the local Invoice view from retaining the prior balance.

## Full and excess Credit Notes

**PASS for capacity floor.** Full and excess Credit Notes produce zero collectible capacity rather than a negative amount. Existing customer-credit treatment remains outside this helper and was not redesigned.

## Allocation reversal

**PASS in existing governed path.** Active allocation filtering and reversal accounting restore capacity once; replay is idempotent.

## Credit Note reversal / void / cancellation

**NOT SUPPORTED as a posted-status edit.** Posted Credit Notes are append-only and cannot be status-edited or financially edited. The repository uses controlled corrective/reversal Credit Note entries and existing Accounting semantics rather than a direct void/cancellation transition. No unsupported lifecycle was invented.

## Legacy Invoice Payment — material failure

**FAIL.** The production `recordInvoicePaymentLocal` path still calls `validatePaymentApplication(invoice, ..., effectiveInvoicePayments(invoice.id))`. That validation delegates to `calculatePaymentState`, whose balance is based on Invoice total and effective payments but does not subtract posted Credit Notes.

Independent reproduction against the real API:

```text
Invoice:                       ₹10,000
Posted Credit Note:             ₹2,000
Observed Invoice balance:       ₹8,000
Direct Invoice Payment request: ₹9,000
Result:                         ACCEPTED
Persisted Payment:              ₹9,000
```

This is a material financial-capacity bypass. It can create a direct A/R Payment greater than the true ₹8,000 receivable even though the new Allocation and PAY-ATOMIC paths reject the same economic overage. The subsequent projection may show zero, but the Payment itself has already bypassed the canonical capacity authority.

## Receipt-first Payment and refunds/reversals

**PASS for the exercised receipt-first and allocation paths.** Unapplied receipts remain Customer Advance; allocation/reversal uses the existing accounting primitives. Existing refund/reversal semantics were preserved. The direct legacy Payment failure above remains a separate blocker.

## Customer, business, workspace, and currency isolation

**PASS for covered canonical paths.** Existing Payment/Allocation lineage guards remain active. Credit Note creation now fails closed on source-Invoice currency mismatch. Cross-business and customer-lineage protections remained passing in the relevant suites. No FX or cross-workspace aggregation was introduced.

## Invoice.balanceAmount

**FAIL — repository-wide authority closure incomplete.** `balanceAmount` is correctly treated as a compatibility projection by the new helper, but production consumers still read it directly for financial decisions:

- `recordInvoicePaymentLocal` relies on `calculatePaymentState` rather than the canonical Credit Note-adjusted capacity;
- the legacy Razorpay Invoice order route in `server.js` uses `invoice.balanceAmount` for the provider amount;
- the legacy Invoice payment HTTP route validates against `existing.balanceAmount` before calling the legacy Payment path;
- `createInvoicePaymentLink` derives its amount from `invoice.balanceAmount`;
- `recordGatewayPayment` falls back to the payment-link/balance projection;
- several AI and presentation consumers read the projection, which is acceptable only where they do not authorize financial mutation;
- PostgreSQL synchronization/reporting reads the projection as a stored compatibility value and must not be treated as the canonical capacity authority.

The first five are the material collection/payment-capacity consumers. The canonical helper is not yet the sole authority for all financial collection routes.

## PaymentRequest

**PASS within package scope.** New PaymentRequest capacity is bounded by ₹8,000 after the ₹2,000 Credit Note. No PAY-REQ-03A reissue, link, notification, or provider lifecycle work leaked into 3C.32.

## Accounting

**PASS for canonical flows; FAIL for legacy direct-payment completeness.** Credit Note journals reduce A/R, receipt-first journals post Customer Advance, and Allocation journals transfer Customer Advance to A/R. The new helper creates no journals. However, the accepted legacy ₹9,000 direct Payment would create a direct A/R effect beyond the true Credit Note-adjusted capacity.

## Reporting

**PASS for the reported Credit Note scenarios.** Receivables and ageing already derive Credit Note-adjusted values. The remaining divergence is between those reports and the legacy direct Invoice Payment acceptance path, not the canonical Allocation/PAY-ATOMIC paths.

## Idempotency and failure atomicity

**PASS for covered canonical flows.** Allocation, Credit Note, reversal, and PAY-ATOMIC replay behavior remained stable. Over-capacity canonical Allocation fails before financial mutation. This does not cure the legacy direct-payment bypass.

## Concurrency

**STRUCTURALLY PASS; LIVE VERIFICATION UNAVAILABLE.** The canonical Allocation/PAY-ATOMIC mutations continue to use the existing authoritative PostgreSQL mutation boundary, reload/lock/CAS/persistence flow. Live multi-process Credit Note-versus-Allocation/PAY-ATOMIC execution remains `UNVERIFIED — ENVIRONMENTAL`.

## Production bypass sweep

**FAIL.** The sweep found the legacy direct Invoice Payment path described above, plus legacy provider/link amount paths that consume `balanceAmount` instead of the canonical helper. These are not merely display consumers because they can determine the amount requested or accepted for Invoice collection.

The direct Accounting primitive remains a lower-level journal authority with lineage checks; it is not a public allocation-creation route. The material bypass is the Store/API legacy Payment creation path and its HTTP/provider callers.

## Test quality

**PASS for the tests that were added, but insufficient for acceptance.** The new tests execute production code and would fail if the canonical Allocation/PAY-ATOMIC guards were removed. They do not cover direct Invoice Payment after a Credit Note, nor all legacy provider/link callers. That missing adversarial coverage is consistent with the independent failure.

## Regression verification

Focused and relevant suites passed:

- focused API/Allocation/Atomic run: **194 tests passed, 0 failed**;
- broad relevant serial regression: **263 tests passed, 0 failed**;
- `npm run lint`: passed;
- `npm run build`: passed;
- `npm run db:verify-reports`: passed;
- `git diff --check`: passed, with only existing LF-to-CRLF warnings.

Passing regression tests do not close the newly reproduced legacy-payment bypass.

## Report 82 review

**CORRECTION REQUIRED.** Report 82 accurately describes the new helper and its adoption by PaymentRequest, Allocation, and PAY-ATOMIC, but it overstates the closure of the Invoice capacity authority by not accounting for the legacy direct Invoice Payment and provider/link consumers. Report 82 was not edited during this read-only gate.

## Required correction

Select the smallest surgical follow-up:

**`3C.32A / ACCT-AR-OUTSTANDING-01A-CORR — Legacy Invoice Payment and Collection Caller Closure`**

It should route legacy direct Invoice Payment validation and legacy Invoice Razorpay/payment-link amount decisions through the canonical Credit Note-adjusted capacity, preserve historical direct-to-A/R accounting, and add adversarial tests proving that a ₹9,000 legacy collection cannot bypass an ₹8,000 true A/R capacity. It must not implement PAY-REQ-03A or redesign Payment/Accounting.

## Approved commit files

**None.** The candidate is not approved for commit. The four-file boundary must remain uncommitted until the surgical correction and a new combined acceptance gate pass.

## Staging / commit / push

**NONE.** No files were modified, staged, committed, or pushed by this gate.

## Final verdict

**PHASE 3.32 FINAL ACCEPTANCE — CORRECTION REQUIRED**

The new canonical authority is sound for PaymentRequest, Allocation, and PAY-ATOMIC, but the financial foundation cannot be committed while legacy direct Invoice Payment and collection routes can still accept or request amounts based on stale/non-Credit-Note-adjusted capacity.
