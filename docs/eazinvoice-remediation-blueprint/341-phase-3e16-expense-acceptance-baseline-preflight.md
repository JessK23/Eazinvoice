# Phase 3E.16 — PostgreSQL Expense Acceptance Baseline Preflight

## Scope

Read-only preflight only. No Playwright acceptance run and no financial database mutation were performed.

## Automated safeguards

Sixteen focused tests passed, covering:

- category-to-ledger mapping and canonical-ID reconciliation;
- bank/cash identity and business scoping;
- atomic Expense posting and reversal;
- idempotency and duplicate-reversal prevention;
- bank/cash sufficiency and exact-balance behavior;
- rejection without partial persistence.

## Live PostgreSQL result

The SELECT-only baseline inspector could not connect in this Codex environment because `DATABASE_URL` is unavailable. Therefore, current live balances, matching Expense count, database identity, and current PostgreSQL baseline were not independently verified here.

The prior reference values—bank ₹17,850 and cash ₹500—remain historical references only.

## Ledger mapping and code review

The browser now resolves the Office Supplies category to the business-scoped account code `5100` and submits the canonical ledger ID returned by the ledger authority. The backend resolver preserves the legacy state identity only when owner, business and account code match.

The funding account is still required to pass the authorized business-scoped bank/cash validation before posting.

## Verdict

**BLOCKED — live read-only baseline not independently verified.**

Run from the permitted Windows PowerShell environment, with the existing isolated test connection loaded but not printed:

```powershell
node scripts/postgres-readonly-baseline-inspector.mjs
```

Proceed to Playwright only if that inspector verifies `eazinvoice_test`, the runtime role, current bank/cash balances, no matching acceptance Expense, and no duplicate/partial transaction. No database correction or acceptance retry is authorized by this preflight.

