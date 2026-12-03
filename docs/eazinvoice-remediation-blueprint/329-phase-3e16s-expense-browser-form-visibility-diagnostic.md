# Phase 3E.16S — Expense Browser Form Visibility Diagnostic

## Verdict

**BLOCKED — PLAYWRIGHT AUTHENTICATION ORDER IS INCORRECT**

## Root cause

The Expense form exists in `apps/web/dashboard.html` with the expected selector `#expenseCreateForm`.

The acceptance spec currently does this:

1. Navigates directly to `dashboard.html#expense-create`.
2. Only afterward writes the session token to `sessionStorage` and `localStorage`.
3. Reloads the page.

However, `dashboard.js` executes `requireSession()` during module initialization. The initial dashboard navigation therefore occurs before the token is available and may redirect or initialize an unauthenticated page. The subsequent reload does not reliably restore the intended authenticated dashboard state.

The failure is therefore a browser authentication/navigation sequencing defect, not an Expense accounting or selector defect.

## UI evidence

- `#expenseCreateForm` exists in `apps/web/dashboard.html`.
- Current field selectors exist: date, payee, amount, description, category, funding account, and submit button.
- `showDashboardPage()` supports the `expense-create` hash.
- The existing session-only verification correctly establishes the token before navigating to the dashboard, confirming the safer sequence.

## Minimal test correction

The acceptance spec should establish the token on an already-served same-origin page first, then navigate to:

```text
/apps/web/dashboard.html#expense-create
```

It should verify `/me` with the token before waiting for `#expenseCreateForm`. The financial actions must remain unchanged and the existing server-side ceilings must remain active.

## Database status

The failed run reached no form submission code. It did not provide an independent PostgreSQL postcheck. The database baseline must therefore be checked from normal Windows PowerShell before any retry; Codex did not query PostgreSQL.

## Restrictions respected

- No acceptance rerun.
- No Expense posting, reversal, or rejection.
- No fixture changes.
- No accounting or ceiling changes.
- No production access or Git operation.

## Safe next step

Make only the Playwright authentication-order correction, run its focused browser navigation check without submitting a form, and independently verify the database baseline. Then request/resume the financial acceptance only if the baseline is unchanged.
