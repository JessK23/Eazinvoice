# Phase 3E.16R — Final Expense Acceptance Preflight

## Verdict

**READY FOR LOCAL WINDOWS EXECUTION — BASELINE MUST PASS FIRST**

## Static verification

- The existing PostgreSQL Playwright config targets `expense-postgres-acceptance.spec.js` only.
- It runs serially with one worker and `retries: 0`.
- Its `webServer.reuseExistingServer` is `false`; running the standard command would attempt to start a second server.
- The acceptance spec performs exactly one session bootstrap, one ₹250 bank Expense, one reversal of that Expense, and one ₹501 cash rejection.
- The spec uses `E2E_ALPHA_EMAIL`, `E2E_BETA_EMAIL`, and `EAZINVOICE_E2E_AUTH_SECRET`.
- The guarded server enforces `eazinvoice_test/eazinvoice_test_runtime`, posting ceiling `1427`, and reversal ceiling `1468`.

## Safe execution decision

Keep the existing server on port `3113`. Use a temporary client-only Playwright config with `reuseExistingServer: true` and no server command. This avoids launching a second server and does not modify the application configuration.

Before the test, run a separate read-only PostgreSQL identity/baseline check from normal Windows PowerShell. If identity, balances, fixture IDs, or baseline counts differ, stop before Playwright.

No live execution was performed by Codex.
