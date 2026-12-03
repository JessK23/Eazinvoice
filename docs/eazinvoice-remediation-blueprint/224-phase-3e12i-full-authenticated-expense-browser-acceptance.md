# Phase 3E.12I — Full Authenticated Expense Browser Workflow Acceptance

## Scope

This was a controlled browser-to-PostgreSQL acceptance run against the isolated `eazinvoice_test` database. No production database, deployment, staging, commit, or push was used. The run was stopped at the first financial submission defect; no cleanup or deletion of financial fixtures was performed.

## Environment evidence

- Database identity: `eazinvoice_test`
- Database role: `postgres` (test-environment hardening limitation remains documented)
- Guarded E2E session: HTTP 201
- Persistence mode: PostgreSQL
- Authenticated Chromium session: established
- Alpha workspace: `biz_0014`
- Retained funding fixtures: bank `bacc_0011` / ledger `1120`; cash `bacc_0012` / ledger `1131`
- Expense form: loaded successfully
- Eligible Expense options shown: `5100` and `5300`
- Eligible funding options shown: bank and cash
- Clearing account `1110`: not offered as a funding option

## Blocking finding

The first authorized bank-funded browser submission (₹1,500, expense account `5100`, bank account `bacc_0011`) was rejected by the backend before persistence:

```text
HTTP 500 — Expense ledger account is missing or ambiguous.
```

The browser translated this to “Multiple possible matches exist. Choose the correct transaction explicitly.” The isolated database contained both an owner-scoped and a business-scoped active row for each Expense code:

| Code | Owner-scoped row | Business-scoped row |
|---|---|---|
| 5100 | `acct_0148`, `company_id = NULL` | `usr_0014:biz_0014:5100`, `company_id = biz_0014` |
| 5300 | `acct_0150`, `company_id = NULL` | `usr_0014:biz_0014:5300`, `company_id = biz_0014` |

The Web account list correctly exposes the business-scoped IDs, but the PostgreSQL-backed Expense transaction store does not select the business-scoped candidate uniquely. This is a backend/store scope-resolution defect, not a browser-only validation issue.

## Financial safety result

- Bank Expense persisted: no
- Cash Expense persisted: not attempted
- Expense journal posted: no
- Reversal created: no
- Insufficient-cash scenario: not attempted
- Idempotency/double-click scenario: not attempted because the first valid submission was blocked
- Detail/reload/reversal workflow: not attempted
- Tenant-isolation transaction workflow: not attempted
- Retained opening journal and funding fixtures: unchanged

The failure occurred before financial mutation, which is safe behavior, but it prevents acceptance of the complete workflow.

## Tests and limitations

- Browser readiness and authenticated session: passed
- Form/account eligibility: passed
- Full financial browser workflow: blocked by the account ambiguity defect
- Focused regression suite: not rerun after this blocked browser attempt
- PostgreSQL financial runtime tests from the preceding phase remain separately accepted; this browser-specific PostgreSQL path exposed an additional integration gap
- Production deployment: not authorized

## Required correction

Correct the Expense transaction-store account resolution so a validated `businessId` selects the business-scoped ledger account deterministically and does not merge or treat legacy owner-scoped rows as competing candidates. Preserve legacy account behavior for legacy/no-business workflows, and add a regression proving that repeated PostgreSQL browser submissions resolve `5100`/`5300` uniquely without altering existing ledger rows.

Do not delete the valid bank/cash fixtures or opening journal, change the unique index, or weaken account validation. After the correction, repeat the full authenticated browser workflow and independently verify persistence, balanced journals, cash rejection, reversal, idempotency, and tenant isolation.

## Verdict

**CORRECTION REQUIRED — FINANCIAL INTEGRITY DEFECT**

