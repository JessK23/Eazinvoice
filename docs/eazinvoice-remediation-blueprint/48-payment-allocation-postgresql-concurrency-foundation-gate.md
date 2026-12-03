# EazInvoice — Phase 3C.11A Payment Allocation PostgreSQL Concurrency Foundation Gate

## BASELINE

- Branch: `main`
- `HEAD`: `4883ccc59ced135928207a11b993d4c16feb9f5d`
- `origin/main`: `4883ccc59ced135928207a11b993d4c16feb9f5d`
- The existing uncommitted PAY-BASE-02 candidate was preserved exactly.
- `android/app/build.gradle`, Reports 45–47, and unrelated untracked artifacts were preserved.
- No production code, tests, or existing reports were modified.
- No files were staged, committed, pushed, reset, restored, stashed, or cleaned.

## CURRENT PERSISTENCE ARCHITECTURE

AUTH-01 is a PostgreSQL-backed generic state authority with a runtime snapshot:

1. `createServerAsync()` validates PostgreSQL and creates the adapter in `apps/api/src/server.js:6935-6949`.
2. `createPostgresPersistenceAdapter()` loads one state snapshot at startup and exposes an asynchronous `save()` in `apps/api/src/postgres-persistence-adapter.js:68-80`.
3. `createStore()` loads that snapshot into process memory in `apps/api/src/store.js:265-272`.
4. Every store mutation calls synchronous `persist()`, which invokes `persistenceAdapter.save(...)` without awaiting it in `apps/api/src/store.js:425-477`.
5. PostgreSQL state persistence runs `withPostgresTransaction()` in `apps/api/src/postgres-state.js:274-330`, replacing `eazinvoice_state_documents.state`, rebuilding `eazinvoice_records`, and synchronizing normalized financial tables.
6. The authoritative state document is keyed by `STATE_KEY = "primary"` in `apps/api/src/postgres-state.js:55`; its schema has a version column in `database/migrations/002_postgres_state_document.sql:3-10`.
7. If the state document is absent, reconstruction reads `eazinvoice_records` and derives counters in `apps/api/src/postgres-state.js:333-356`.

The repository already has a pool and transaction helper in `apps/api/src/postgres.js:29-81`, including `BEGIN`, optional tenant session settings, `COMMIT`, and `ROLLBACK`. It does not currently provide row locking, optimistic version compare-and-swap, allocation-specific atomic mutation, or a shared transaction-scoped state mutation API.

Existing PostgreSQL transaction blocks in core sync and scripts are used for synchronization and validation. Repository search found no application `SELECT ... FOR UPDATE`, allocation lock, allocation advisory lock, or general snapshot version compare-and-swap. The migration validation advisory lock in `scripts/postgres-check.mjs` is a migration-tool lock, not a financial mutation boundary.

Normalized tables exist for invoices and payments (`database/migrations/003_core_business_tables.sql:76-108` and `183-205`), and vendor bills are synchronized separately. However, `paymentAllocations` is currently represented in the generic state collections and is not an independent normalized allocation table. The current allocation correction therefore correctly registered it in `STATE_COLLECTIONS`, but that registration does not create concurrency semantics.

## CURRENT ALLOCATION WRITE PATH

The actual path is:

`POST /payment-allocations`
→ `apps/api/src/server.js:6251-6264`
→ `api.createPaymentAllocation()` in `apps/api/src/index.js:1992-2004`
→ `store.createPaymentAllocation()`
→ Payment lookup at `apps/api/src/store.js:3106-3113`
→ document, tenant, direction, and direct-lineage validation at `apps/api/src/store.js:3115-3134`
→ idempotency lookup at `apps/api/src/store.js:3138-3149`
→ Payment availability calculation at `apps/api/src/store.js:3081-3090`
→ target outstanding and existing allocation calculation at `apps/api/src/store.js:3151-3157`
→ in-memory allocation append at `apps/api/src/store.js:3159-3175`
→ asynchronous `persist()` at `apps/api/src/store.js:3175-3177`.

The corrected direct-lineage rules remain intact: an Invoice-bound Payment can target only its original Invoice, and a Vendor-Bill-bound Payment can target only its original Vendor Bill. No unbound Payment or Payment Request behavior is introduced by this gate.

## CONFIRMED RACE CONDITION

The current write path permits this sequence:

```text
Initial state: Payment P has ₹10,000 available; Invoice I has ₹10,000 outstanding.

Process A loads the shared state snapshot.
Process B loads the shared state snapshot.

A calculates P available = ₹10,000 and I outstanding = ₹10,000.
B calculates P available = ₹10,000 and I outstanding = ₹10,000.

A appends allocation A for ₹7,000 and starts asynchronous full-state persistence.
B appends allocation B for ₹7,000 from its stale snapshot and starts persistence.

Both requests passed validation. The resulting state can exceed either authority,
and the later full snapshot write can overwrite the earlier allocation as well.
```

This is a confirmed architectural race from the production code, not an inference from the absence of a test. The process-local synchronous function boundary cannot serialize separate Node processes, and the asynchronous snapshot save adds stale-writer risk.

## POSTGRESQL AUTHORITATIVE STATE

For this feature, the authoritative object already owned by AUTH-01 is the `eazinvoice_state_documents` row with `state_key = 'primary'`, including its `state` JSON and `version`. `eazinvoice_records` and normalized tables are projections/reconstruction support in the current architecture; they are not independently safe allocation authorities.

Locking only a normalized Payment row would be insufficient because:

- allocations are currently stored in the generic state document;
- target outstanding is reconstructed from the same runtime state and document fields;
- a stale full-snapshot writer could still overwrite an allocation unless the shared state write boundary participates in the same protocol.

The authoritative concurrency boundary must therefore protect the current state-document mutation, not introduce a second allocation store.

## LOCKING OPTIONS REVIEWED

### Option A — Lock the Payment indexed record

Insufficient. `eazinvoice_records` is rebuilt from the state snapshot, while allocation validation reads the runtime snapshot. It does not serialize the target document, the allocation collection, or stale state-document writers. It would also not cover two different Payments competing for one document.

### Option B — Lock Payment and target document records

Insufficient in the current architecture. It could protect normalized rows only if allocation amounts and outstanding balances were authoritative there. They are not. It would require a new allocation table and a new authoritative settlement calculation, which would be a broader redesign and risk a second authority.

### Option C — Transaction-scoped PostgreSQL advisory locks

Useful only as an implementation detail, not sufficient alone. Advisory locks could serialize a Payment key and document key, but the current mutation still reads/writes the in-memory snapshot and the generic save path does not require all writers to acquire the same lock. Advisory locks also need deterministic multi-resource ordering and do not protect a stale snapshot overwrite unless combined with the state-document write protocol.

### Option D — Optimistic version compare-and-swap

Necessary as a stale-writer defense, but insufficient as the sole allocation mechanism unless the allocation operation reloads the latest state inside a transaction and retries or fails on a version conflict. The existing `version` column is incremented by `saveStateToPostgres()` but is not currently used in a `WHERE version = ...` compare-and-swap.

### Option E — Allocation transaction over the existing generic state authority

Best fit. Add a transaction-scoped AUTH-01 state mutation primitive that locks or otherwise serializes the `primary` state document, reloads the latest state inside the transaction, revalidates Payment availability and document outstanding, applies the allocation, and persists the new state through the same PostgreSQL transaction. The ordinary PostgreSQL snapshot save path must use the same serialization/version protocol so an older process cannot overwrite a newer allocation.

## SELECTED CONCURRENCY PRIMITIVE

**A dedicated PostgreSQL transaction-scoped generic-state mutation primitive, implemented as a small AUTH-01 extension.**

The preferred mechanism is:

1. Begin a transaction using the existing `withPostgresTransaction()` pool/transaction authority.
2. Serialize access to `eazinvoice_state_documents(state_key = 'primary')` with `SELECT ... FOR UPDATE`; use a transaction advisory initialization lock only for the first-row creation case.
3. Read the latest state and version inside that transaction.
4. Recalculate Payment availability, target outstanding, direct-bound lineage, tenant scope, and idempotency from that latest state.
5. Apply exactly one allocation to the transaction-local state.
6. Update the state document and indexed records using the same client and transaction, incrementing version.
7. Commit; return the committed allocation.
8. Roll back all changes on any validation, persistence, or synchronization failure.

The ordinary snapshot writer must either acquire the same state-document lock or use a version compare-and-swap that fails rather than overwriting a newer version. Without that companion change, an allocation-only lock is not safe.

This primitive serializes allocation mutations against the current single-document AUTH-01 authority. It may be globally serialized rather than Payment-key granular; that is the smallest correct boundary supported by the current storage model. Finer Payment/document locking should be considered only after allocation state has a normalized first-class authority.

## DEADLOCK STRATEGY

The selected first implementation locks one authoritative state-document row, so there is no multi-resource lock ordering and no allocation deadlock graph. All allocation transactions use the same `state_key = 'primary'` lock order.

If future optimization introduces Payment/document advisory locks, the package must define a canonical sorted lock-key order and bounded retry for PostgreSQL deadlock/serialization errors. It must not acquire Payment and document locks in request order.

## IDEMPOTENCY INTERACTION

Idempotency is evaluated inside the locked transaction against the latest state:

- same business, key, and identical Payment/document/amount/currency payload → return the one committed allocation as a safe replay;
- same key with any changed payload → conflict;
- two concurrent identical requests → one inserts, the second waits, sees the committed key, and replays;
- two different keys competing for insufficient Payment or document availability → the first committed transaction wins and the later transaction fails after revalidation.

No application-memory map or process-local idempotency check is authoritative.

## PAYMENT AVAILABILITY GUARANTEE

Payment availability is recomputed after the transaction obtains the authoritative state lock, using the existing active-allocation and Payment-reversal rules. Because competing allocation mutations cannot validate against the same unlocked snapshot, committed active allocations cannot exceed the Payment amount after posted reversals.

The guarantee depends on every PostgreSQL snapshot writer honoring the same lock/CAS boundary. That is part of the selected package, not an optional follow-up.

## DOCUMENT OUTSTANDING GUARANTEE

Invoice/Vendor Bill outstanding is also recomputed from the latest locked state. Payment locking alone is not sufficient: different Payments may target the same document. The single state-document transaction serializes both the target document check and the allocation collection update, preserving the current legacy balance authority without making allocations part of `paidAmount` or `paymentStatus` yet.

## ROLLBACK GUARANTEE

The existing transaction helper already rolls back on callback failure at `apps/api/src/postgres.js:60-80`. The future primitive must keep allocation append, state-document update, indexed-record replacement, and any normalized synchronization on the same client transaction. A failed validation or persistence step must leave:

- no allocation;
- no counter increment;
- no idempotency key claim;
- no changed Payment availability;
- no changed document availability.

## MULTI-PROCESS GUARANTEE

With the selected boundary, separate API instances use PostgreSQL transaction ownership rather than Node memory. A later transaction sees the committed latest state after waiting for the row lock. Stale generic snapshot writers cannot overwrite that state if they use the same lock or fail their version compare-and-swap.

The current repository does **not** provide this guarantee yet. It is the purpose of the selected next package.

## ACCOUNTING AUTHORITY IMPACT

None. The primitive must not create journals, financial events, AR/AP postings, Payment reversals, refunds, or change the existing accounting authority. Payment Allocation remains non-accounting metadata/application state in this package.

## BANKING AUTHORITY IMPACT

None. The primitive must not create bank transactions, statement lines, matches, unmatches, or auto-reconciliation. Banking remains the reconciliation authority.

## AUTH-01 IMPACT

Small extension required; replacement is not required.

The extension must make the PostgreSQL state-document write boundary transaction-aware and stale-writer-safe. It must not add a second allocation persistence authority or bypass the existing pool, RLS session configuration, state document, indexed records, reconstruction path, or financial synchronization checks.

## EXPECTED IMPLEMENTATION FILES

Expected narrow implementation boundary, subject to the implementation package's final code review:

```text
apps/api/src/postgres.js
apps/api/src/postgres-state.js
apps/api/src/postgres-persistence-adapter.js
apps/api/src/store.js
apps/api/src/index.js
apps/api/src/server.js
tests/payment-allocation-postgres-concurrency.test.js
tests/payment-allocation.test.js
```

`database/migrations/` should remain unchanged unless implementation evidence proves the existing state-document row cannot support the transaction boundary. A new allocation table or broad migration is not selected by this gate.

## FORBIDDEN FILES / BEHAVIOR

The implementation must not change:

- `apps/api/src/accounting-service.js` or accounting posting authority;
- Banking/reconciliation services;
- Payment creation, reversal, refund, or gateway authority;
- Invoice/Vendor Bill legacy balance authority;
- Web, Mobile, or Eazy surfaces;
- Payment Request, Bound/Unbound Payment model, Razorpay, UPI, Expense, or Quotation;
- AUTH-01 into a second persistence authority;
- production behavior into an in-memory mutex-only solution.

## TEST PLAN

The future package must provide executable PostgreSQL integration coverage, using two real clients/connections where infrastructure permits:

1. two concurrent allocations against one Payment;
2. two concurrent allocations against one Invoice;
3. two concurrent allocations against one Vendor Bill;
4. concurrent same-key identical requests produce one allocation and one replay;
5. concurrent same-key different payloads produce one allocation and one conflict;
6. allocation rollback on persistence failure;
7. Payment availability is unchanged after failed transaction;
8. document availability is unchanged after failed transaction;
9. tenant/business isolation;
10. allocation reconstruction after restart;
11. no duplicate accounting event or journal;
12. no Banking mutation;
13. stale writer/version conflict cannot erase a committed allocation;
14. direct Invoice/Vendor Bill Payment lineage remains enforced;
15. counter and idempotency state remain consistent after commit and rollback.

An in-memory test may remain as a unit test, but it cannot be the acceptance evidence for the concurrency guarantee.

## PAYMENT REQUEST FUTURE COMPATIBILITY

Compatible. A future Bound Payment can enter this same transaction with its predetermined Invoice target. The allocation primitive can validate the Payment's direct Invoice lineage and perform the automatic allocation without redesigning the transaction boundary.

Payment Request, Pay Now, dynamic QR, and gateway behavior are not implemented here.

## UNBOUND PAYMENT FUTURE COMPATIBILITY

Compatible if introduced later as a distinct Payment type. The same transaction can accept a future reconciliation-confirmed unbound Payment and a deterministic or user-confirmed target, while retaining the current rejection of bound Payment reinterpretation. Unbound Payment is not implemented or authorized by this gate.

## STOP CONDITIONS

The evidence does not require replacing AUTH-01, creating a second persistence authority, redesigning Payment, changing Accounting or Banking, or implementing gateway/UI/mobile domains. If implementation discovers that the existing state-document row cannot be locked and written through one client transaction, work must stop rather than introduce an allocation table as an uncoordinated shadow authority.

## SELECTED NEXT PACKAGE

**PAY-BASE-03 — PostgreSQL Payment Allocation Transaction Boundary**

This package is intentionally an AUTH-01 extension: one transaction-scoped generic-state mutation primitive plus the allocation API's use of it and the corresponding multi-process integration tests. It must be implemented and accepted before PAY-BASE-02 final acceptance or any Bound Payment Request/Pay Now work.

## FINAL VERDICT

**PHASE 3C.11A PAYMENT ALLOCATION POSTGRESQL CONCURRENCY FOUNDATION GATE — ONE PACKAGE SELECTED**

The current race is confirmed. The smallest evidence-supported solution is a PostgreSQL transaction-scoped mutation boundary over the existing AUTH-01 state document, with shared snapshot-writer locking or compare-and-swap. No production code was changed by this gate.
