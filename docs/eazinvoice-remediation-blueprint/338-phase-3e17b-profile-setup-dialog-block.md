# Phase 3E.17B — Profile Setup Dialog Blocking Expense Acceptance

## Root cause

The authenticated Alpha dashboard correctly opened the Expense form, but `dashboard.js` also evaluates the profile completeness state and calls `showProfileSetupDialog()`. The test user has incomplete account or business profile fields, so the native modal dialog becomes the top-layer element and intercepts pointer events intended for `#expenseCreateSubmit`.

## Correction

The PostgreSQL acceptance spec now detects a visible `#profileSetupDialog`, clicks its normal **Remind me later** button, and asserts that the dialog closes before filling or submitting the Expense form.

No force-click, DOM removal, CSS hiding, fixture repair, or accounting change was introduced. Authentication, client-only port `3113` configuration, and financial guards remain unchanged.

## Validation

Added a focused source regression test confirming the normal dismissal path and rejecting force-click or DOM-hiding workarounds.

Financial acceptance was not executed.

## Verdict

**READY FOR CONTROLLED ACCEPTANCE — pending local Windows execution.**

Run only after the read-only balance preflight passes:

```powershell
npx playwright test --config=playwright.postgres.client.config.js
```

