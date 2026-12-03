# Report 275 — Phase 3E.14J Expense Form Input Retention Diagnosis

**Package:** ACCT-EXPENSE-01  
**Mode:** Read-only browser and source diagnosis  
**Date:** 2026-10-14  
**Database writes:** None  
**Financial submissions:** None

## Scope

The previous browser attempt reported that payee, amount and description values were not retained. This review distinguished an application form defect from an obstructed browser interaction and verified the result without submitting the form.

## Baseline

- Branch: `main`
- `HEAD`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- `origin/main`: `fc5b196942249c61cb953f96f94195718a44b4f3`
- Staging index: empty
- No source, test, configuration, database or deployment changes were made.

The existing local server and guarded Alpha session were used. The selected workspace was `usr_0020` / `biz_0020`.

## Source inspection

Inspected:

- `apps/web/dashboard.html` — `#expenseCreateForm` and the payee, amount, description, category and funding controls.
- `apps/web/dashboard.js` — `renderExpenseCreateForm()`, `loadExpenseCreateAuthorities()`, the Expense submit handler, and category-change handling.
- `apps/web/profile-setup.js` — `showProfileSetupDialog()`.

The Expense renderer updates authority-backed select controls and status text. It does not assign or clear the payee, amount or description values. The submit handler reads those fields through `FormData`; no submit path was invoked during this diagnosis.

## Browser evidence

The authenticated Chromium probe loaded the Expense form and received the expected read-only authority data:

- Expense categories: `expcat_0001`, `expcat_0002`.
- Funding accounts: `bacc_0013`, `bacc_0014`.
- Expense authority response: loaded successfully.
- The only observed `/expenses` request was the existing dashboard `GET`; no `POST /expenses` occurred.

At the first interaction point, the form fields were present and technically enabled, but an open `#profileSetupDialog` modal was displayed above the page. The screenshot and DOM state showed the “Complete your EazInvoice profile” dialog with the “Remind me later” form-dialog action. Consequently, the underlying Expense fields were not the active browser surface:

- `fill()` returned with empty values.
- `pressSequentially()` did not enter text.
- Keyboard input could not focus the fields; focus returned away from them.
- The fields themselves were not disabled or read-only, and no relevant form-node replacement was observed.

After dismissing only the non-financial profile dialog through its existing `method="dialog"` action, the same controls retained input normally:

- Payee retained `EazInvoice Browser Test Vendor` after `fill()` and blur.
- Amount retained `250` after `fill()` and blur.
- Description retained `Automated Expense browser acceptance test` after `fill()` and blur.
- Category and funding selection retained `expcat_0001` and `bacc_0013`.
- Focused keyboard typing also worked after the dialog was closed.

The browser probe observed only the authority/dashboard `GET` request. No financial endpoint, reversal endpoint or mutation request was made.

## Root cause

**Automation/input-sequence issue identified.** The earlier failure was caused by attempting to interact with an Expense form covered by the existing profile-setup modal. It was not caused by the Expense form clearing values, an async authority rerender, or a replaced form node.

The corrected browser sequence is:

1. Establish the guarded Alpha session and select `usr_0020` / `biz_0020`.
2. Navigate to the Expense create route.
3. Wait for the authority controls to load.
4. Detect and dismiss the existing profile-setup dialog using its existing “Remind me later” dialog action, without navigating to profile setup.
5. Fill and verify the Expense fields.
6. Only in a separately authorized phase may the test submit the financial transaction.

No application-source correction is required by this diagnosis.

## Database and safety verification

- No Expense was created.
- No reversal was created.
- No journal, balance, category, bank/cash or ledger record was modified.
- Existing Alpha records and balances were preserved.
- Beta business isolation was not altered.
- No source or test files were changed.
- No staging, commit, push or deployment occurred.

## Verdict

**AUTOMATION INPUT ISSUE IDENTIFIED — CORRECTED BROWSER SEQUENCE READY**

The previously approved financial manifest remains unchanged. A fresh explicit authorization is required before any browser financial submission.
