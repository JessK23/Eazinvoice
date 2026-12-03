# 14 — Accounting authority preservation

| Source | Consequence | Preserve | Checks |
|---|---|---|---|
| Invoice finalize | AR/revenue/tax/event/report | accounting/financial service | period/idempotency |
| Customer payment | receipt/AR/cash | payment/event service | duplicate retry |
| Credit/refund/reversal | correction/event | credit/refund/reversal service | lifecycle |
| Vendor bill/payment | AP/expense/cash | vendor-bill/payment service | period/idempotency |
| Vendor credit | AP adjustment | vendor-credit service | application |
| Bank transaction | cash/reconciliation | bank service | explicit match |
| Manual journal | journal/ledger | accounting service | role/period |
| Expense (future) | direct expense/bank | existing posting authority | new workflow only |

No UI restructuring may introduce client-side posting or duplicate accounting truth. EAZ-006/015/016/020/036.

