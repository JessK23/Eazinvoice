# 10 — Expense process architecture

Target: Purchases → Expenses → expense draft → save/post according to established financial authority → bank/cash/accounting consequence → reports/compliance derived data.

An expense may reference a vendor/merchant, receipt, tax and account, but it is not automatically a vendor bill. Phase 3A identified no clearly dedicated `/expenses` route or dedicated screen. Before BUILD is declared, search runtime store/model, generic records, accounting events and hidden forms; likely outcome is reuse of existing financial/accounting/document capabilities plus a dedicated surface, not a new accounting engine.

