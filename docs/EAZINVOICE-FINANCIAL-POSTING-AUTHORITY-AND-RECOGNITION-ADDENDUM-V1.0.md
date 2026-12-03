# EazInvoice Financial Posting Authority and Recognition Addendum — Version 1.0

Status: **OWNER APPROVED**  
Approval date: **30 November 2026**

This addendum supplements FIN-01–FIN-27; it does not replace or weaken them.

## FIN-28 — Single authoritative accounting posting

Original invoices, payments, allocations, refunds, credits and reversals remain authoritative commercial transactions. Financial events are authoritative posting identity, status, idempotency and lineage. Journal entries and lines are authoritative accounting recognition. Ledger accounts are the company chart of accounts. Ledger transactions and entries are derived or compatibility representations and must not independently recognize the same event. Divergence checks are reconciliation evidence. Historical authority transition requires separate verification.

## FIN-29 — Event-first atomic posting

Validate authorization, company ownership, source, period and eligibility; create a pending event; create the journal and balanced lines; complete reciprocal event/journal linkage; maintain derived representations without duplicate recognition; verify integrity; finalize and commit atomically. Pending events may lack journals temporarily. Posted automatic events may not remain incomplete. Manual, opening, exceptional and corrective paths are explicitly classified. External provider operations are reconciled, not assumed atomically committed with PostgreSQL.

## FIN-30 — Company-scoped recognition and idempotency

Each company has independent charts, events, journals, lines, ledgers, reporting and idempotency identities. `business_id` and `company_id` remain distinct. Equal account codes across companies are allowed; duplicates within one company are rejected. Cross-company financial ownership references and cross-company ledger access are prohibited. Inter-company commercial transactions are permitted only as independently authorized transactions recorded separately within the respective company workspaces; they do not authorize cross-company financial foreign keys, shared ledger ownership or access to another company's financial records. No blanket `source_type/source_id` uniqueness is introduced.

## FIN-31 — Non-destructive authoritative persistence

Posted authoritative records are not deleted, silently rewritten or replaced. Draft edits, reversals, corrective entries and controlled rebuilding of derived projections are permitted under authorization and audit. The existing delete-and-reinsert synchronization path is a mandatory Checkpoint 2 operational blocker and is not changed in R4-B.

## FIN-32 — Source-backed verification

Every structural requirement and fixture uses actual historical schema, actual application source and approved policy. Offline evidence is distinct from PostgreSQL behavior. Fixtures must use complete real columns and isolated expected failures.

Operational application changes, PostgreSQL execution, migration execution, historical correction and production changes remain unauthorized.
