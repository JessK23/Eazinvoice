# 11 — Banking and reconciliation architecture

Bank accounts, statement lines/imports, suggestions, reconciliation matches and summaries already exist as API/service capabilities. Target ownership is Banking. Explicit user actions are import, match, unmatch and create an expense; derived balances/reconciliation summaries must not silently create a new transaction. The same backend bank/reconciliation authority serves Web and Mobile.

