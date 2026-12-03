# 04 — Mobile information architecture

The current single shell can represent the target structure without recreating backend capabilities: Home → Command Center; Sales → customers/quotes/invoices/credits/receipts; Purchases → vendors/PO/WO/bills/expenses/credits/payments; Money → Banking; Reports → Reports; More → Accounting/Compliance/Eazy; Account → Account/Business/Subscription/Team/Settings.

Mobile may use compact navigation and forms, but each action must call the same API/domain method and produce the same business result as Web. A mobile-only shortcut is acceptable only when it is an explicit handoff to the owning process.

