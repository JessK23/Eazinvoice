# Phase 3E.3 — Expense Accounting Contract Approval Gate

## Baseline

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD == origin/main == 814ab49529cb60e9e2085bd46195c58741a44eab`
- Staging index: empty
- No source, database, accounting, staging, commit, push or deployment changes were made.

## Proposed MVP contract

The proposed MVP is a direct, immediately paid, zero-tax business Expense. It is not a Vendor Bill, does not create A/P, and does not initiate an external bank transfer.

Explicit exclusions are unpaid expenses, Vendor Bill settlement, employee reimbursement, advances, prepaids, recurring expenses, capital expenditure, FX, GST/Input ITC, TDS, approval workflows, attachments, Banking matching, Mobile and Eazy parity.

## Financial transaction contract

The future backend command should require:

- authenticated actor and server-resolved business/workspace;
- description and expense date/accounting date;
- positive finite gross amount;
- authoritative business currency;
- validated expense account reference or governed default mapping;
- validated active actual bank/cash destination;
- business-scoped idempotency key and complete payload binding;
- explicit payment mode if the approved command requires one.

Before any mutation, the backend must resolve and validate business membership, workspace scope, posting role, expense account, payment account, currency, amount, zero-tax restriction, accounting period and idempotency state. Client-supplied account names, balances, journal lines, business IDs and status values are not authoritative.

## Journal contract

For the approved zero-tax paid class:

`Dr validated expense account = gross amount`

`Cr validated actual bank/cash account = gross amount`

The journal must be balanced, business-owned, period-valid and linked to the Expense financial event. Account selection must reject missing, ambiguous, inactive, cross-business, wrong-type or wrong-normal-balance accounts. Provider clearing `1110` must not be accepted as an actual bank/cash destination for this command unless a later explicit contract changes that rule.

No browser-provided journal or direct accounting endpoint is permitted.

## Bank/cash authority

The credit account represents an accounting bank/cash ledger selected from an existing authorized bank/cash account. It does not mean that EazInvoice initiated a transfer or that a bank statement line was reconciled. Statement import, matching and unmatching remain Banking operations and must not be part of Expense recording.

The future command must verify the selected bank/cash account belongs to the same business, is active and maps to an eligible ledger account. A clearing account, another business account, an inactive account or a statement-line identifier must fail closed.

## Idempotency and atomicity

- First valid submission: persist the Expense, financial event and balanced journal atomically.
- Same key and identical payload: return the original authoritative result without a second posting.
- Same key with different payload: reject without mutation.
- Concurrent same-key submissions: one economic event and one journal only.
- Validation failure: no Expense, event or journal.
- Journal/persistence failure: roll back the Expense and all related financial state.
- Timeout or ambiguous commit: preserve the key and require lookup/reconciliation; never blindly create a second Expense.
- Only a confirmed persisted result may be returned as success.

These guarantees must be implemented inside the existing authoritative mutation boundary and verified with an isolated PostgreSQL test database before production claims.

## Reversal policy

Recorded Expenses must be immutable. A correction must be a linked compensating financial event through Accounting authority, subject to the existing period rules; it must never rewrite or delete the original journal.

Recommended policy: include a controlled reversal command in the backend package only if it can reuse the existing event/journal/period primitives and pass independent acceptance. Otherwise, ship recording only and keep reversal disabled until a follow-up package. This is an owner decision because omitting reversal creates an operational correction dependency.

## Accounting period

The command must call the existing accounting-period authority for the accounting date. Open periods may post. Closed periods must reject without mutation. Invalid, unsupported or unauthorized backdated dates must reject. Future-dated behavior must follow the existing period policy rather than being invented in the Expense module. A period closing concurrently with posting must be protected by the authoritative transaction/locking model.

## Zero-tax contract

Zero-tax means tax is not merely omitted from the UI: the backend must reject nonzero taxable amounts, GST components, tax rates and tax-ledger account requests for the MVP. No Input GST, TDS or other tax journal may be created. The gross amount remains the expense debit and bank/cash credit. Any future tax-enabled Expense package requires separate evidence, eligibility, component, account and correction rules.

## Expense data contract

### Required

- server-generated Expense identity;
- server-derived business/workspace and actor identity;
- description;
- expense date and accounting date;
- positive gross amount;
- authoritative currency;
- validated expense account reference/mapping;
- validated bank/cash destination;
- business-scoped idempotency key;
- lifecycle status and linked journal/event identity after success;
- creation/audit metadata.

### Optional

- payee/supplier reference as descriptive metadata only;
- payment mode if constrained by the approved command;
- notes.

### Deferred

- tax components, GST registration, TDS, receipt/document references, reimbursement employee, approval metadata, recurrence, project/cost-center, Vendor Bill linkage and FX details.

## Vendor Bill separation

The command must reject or exclude Vendor Bill IDs, A/P accounts, payment allocation inputs, supplier-credit inputs and payable settlement fields. The Web must present direct Expense and Vendor Bill as distinct actions. A supplier invoice that creates an unpaid obligation remains a Vendor Bill and cannot be entered as a paid Expense to bypass A/P controls.

## Tenant and role security

Authentication, business membership, workspace scope and object-level access are mandatory. Expense and both ledger accounts must share the same business. Posting permission must be server-side and should initially be limited to the business owner, administrator or an explicitly authorized accounting role; ordinary viewers and unauthorized team roles must fail closed. The final role matrix requires owner/accounting approval and must be audited with actor, business, Expense, accounts and outcome.

## Reporting authority

The posted journal should feed existing General Ledger, Trial Balance, P&L and bank/cash ledger projections. Reports must remain ledger-derived. The Expense Web surface must not calculate totals or create a parallel expense report. Zero-tax MVP postings must not alter GST reports.

## Implementation acceptance matrix

The future backend package must independently prove:

- valid paid Expense creates exactly one Expense, event and balanced journal;
- zero, negative, non-finite and excessive amounts reject without mutation;
- missing, inactive, wrong-type, wrong-normal-balance and cross-business accounts reject;
- unsupported currency rejects; no FX is inferred;
- nonzero tax/GST fields reject; no tax journal is created;
- closed/invalid accounting periods reject without mutation;
- unauthorized roles and cross-workspace/business access reject;
- same-key replay is idempotent and payload mismatch rejects;
- concurrent submissions produce one economic event;
- persistence/journal failure rolls back all financial state;
- ambiguous outcomes preserve retry identity and do not duplicate;
- reversal, if included, is append-only, linked and idempotent;
- P&L, GL, Trial Balance and bank/cash projections reconcile;
- Vendor Bill, A/P, payment allocation and GST state remain unchanged;
- isolated live PostgreSQL persistence/reload and multi-process tests pass before runtime closure.

Mock/unit tests are useful for validation and mapping. Integration tests must cover store/service atomicity. Live PostgreSQL tests are required for persistence, uniqueness and concurrency. Browser tests belong to the later Web package; Render validation remains separate.

## Unresolved decision register

1. **EXP-APP-01 — Posting roles:** owner/admin only, or an explicitly authorized accountant role? Recommended: owner/admin plus a governed accountant permission; required before API implementation.
2. **EXP-APP-02 — Reversal in MVP:** include controlled reversal now, or recording-only first? Recommended: include only if existing reversal primitives compose atomically; otherwise defer and keep the action unavailable. Required before lifecycle implementation.
3. **EXP-APP-03 — Bank/cash destinations:** allow multiple business-owned actual bank/cash accounts, or one default? Recommended: allow multiple active business-owned accounts selected by ID; reject clearing accounts. Required before API implementation.
4. **EXP-APP-04 — Payee metadata:** allow a descriptive supplier/payee without a Vendor Bill? Recommended: yes, metadata only, with no payable or supplier-credit side effect. Required before data contract is frozen.
5. **EXP-APP-05 — Accounting date policy:** exact future/backdate rules must follow the existing period authority. Recommended: reuse current validation with no Expense-specific override. Confirm before implementation.

## Approval requirements

The contract is internally coherent, but no explicit owner approval is present in the repository. Accounting/product ownership must explicitly approve EXP-APP-01 through EXP-APP-05, especially role authority, reversal scope and bank/cash selection. Approval must precede schema, API or journal implementation.

## Recommended implementation plan

1. **3E.4 — Expense backend domain and atomic accounting implementation:** only after explicit approval; implement persistence, validation, atomic zero-tax paid posting, idempotency and approved reversal scope.
2. **3E.5 — Independent backend financial acceptance:** adversarial accounting, rollback, idempotency, tenant and concurrency review.
3. **3E.6 — Expense Web presentation:** Purchases-owned, backend-authoritative, no browser accounting.
4. **3E.7 — Independent Web acceptance.**
5. **3E.8 — Controlled commit/push.**
6. Runtime PostgreSQL, browser, tenant/role and Render validation remain separate gates.

## Open runtime gates

PostgreSQL test-role isolation, persistence/reload, live concurrency, multi-process validation, browser/responsive behavior, tenant/role runtime verification, Render deployment and production smoke validation remain open.

## Final verdict

**CONTRACT FINALIZED — AWAITING OWNER APPROVAL**

The direct-paid, zero-tax contract is ready for explicit accounting/product approval. It is not yet approved and does not authorize implementation. Report 193 is intentionally left untracked and unstaged.
