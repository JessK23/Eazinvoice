# 11 — Expense capability reuse plan

## Decision

**BUILD a dedicated Expense workflow, not a new accounting engine.** This is a provisional BUILD because Phase 3A found no clear `/expenses` route, dedicated model, or dedicated screen. The implementation search must first inspect generic records/store methods, financial events, bank/cash, AP, tax/compliance, attachments and tests.

## Reuse

Reuse accounting/chart/journal/financial-event authority, bank/cash/reconciliation authority, GST/TDS services, DocumentService for receipts, business/role/entitlement checks, reporting and idempotency. A direct expense should be distinguishable from a vendor bill: direct expense is paid/linked through bank/cash and produces the established accounting consequence; bill creates AP payable and may be paid later.

## Required future package

3E-PUR-02: prove latent capability; define Expense entity/lifecycle only if absent; add API/UI/tests only for the missing slice; no parallel ledger or document store.

