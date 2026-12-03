# 12 — Accounting process architecture

Accounting owns chart of accounts, journal entries, ledger, trial balance, opening balances, periods and year-end. Financial documents produce accounting consequences only through explicit lifecycle/financial-event authority. Reports consume accounting/operational data; they do not become a second ledger. Existing services and migrations 008/009/013/020/021 are preserved. Runtime configuration must decide which persistence read/write path is active before restructuring.

