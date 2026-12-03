# Phase 3E.12U — Migration 025 Mapping Remediation Preflight

## Verdict

**MAPPING PREFLIGHT COMPLETE — CONTROLLED DATA-REMEDIATION REVIEW REQUIRED**

The read-only evidence is sufficient to define a bounded mapping inventory and a safe remediation procedure. It is not authorization to write mappings, rerun the migration against `eazinvoice_test`, post an Expense, or alter any ledger or journal record.

## Baseline and safety

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD == origin/main == fc5b196942249c61cb953f96f94195718a44b4f3`
- No database writes, source changes, financial postings, staging, commit, push, or deployment were performed.
- The inspection target is the isolated `eazinvoice_test` database only.

## Migration contract findings

Migration 025 provides the required durable tables, tenant RLS, uniqueness constraint, chart fingerprint, and transaction-level advisory-lock boundary. Its current implementation is idempotent for a completed migration with the same fingerprint: it returns a replay result before rebuilding mappings.

That early completed-fingerprint path is material. Simply invoking the existing migration again will not repair the empty mapping set for `biz_0014`. A separate, explicitly approved remediation path must use the same transaction and advisory-lock protections while preserving the completed migration record and its fingerprint semantics.

## `biz_0014` inventory

Read-only evidence from the prior PostgreSQL inspections establishes:

| Code | Preserved legacy identity | Canonical identity | Observed lineage / proposed classification |
|---|---|---|---|
| 5100 | `acct_0148` | `usr_0014:biz_0014:5100` | Operating expense; candidate for `historical_compatibility` only after journal and lifecycle checks |
| 5300 | `acct_0150` | `usr_0014:biz_0014:5300` | Provider fee expense; candidate for `historical_compatibility` only after journal and lifecycle checks |
| 1120 | `acct_0151` | `usr_0014:biz_0014:1120` | Bank/cash-linked legacy identity; requires bank and reconciliation lineage confirmation before mapping |
| 1131 | `acct_0152` | `usr_0014:biz_0014:1131` | Cash-linked legacy identity with no direct canonical chart role in the current chart; **manual review** |

The accepted resolver maps the reviewed canonical requests to the preserved state identities above. That compatibility behavior must not be treated as proof that a PostgreSQL mapping row is safe to create.

The earlier read-only inspections also established that most core codes have parallel active legacy and canonical PostgreSQL rows, that the bank fixture `bacc_0011` points to `acct_0151`, that cash fixture `bacc_0012` points to `acct_0152`, and that the opening-balance fixture is linked to posted journal `ob_0012`. Migration AUTH-ACCOUNTING-MIGRATE-01A is marked completed with the current fingerprint, while the durable mapping count for `biz_0014` is zero.

## Candidate authority rules

No mapping may be created merely because account codes match. Before any candidate is written, the remediation must verify for each legacy row:

1. business/company scope and owner scope;
2. account type, normal balance, canonical role, active status, and fingerprint;
3. all journal and journal-line references, preserving every posted `account_id`;
4. bank/cash linkage and any reconciliation matches;
5. opening-balance and settlement lineage;
6. whether exactly one canonical role is justified; and
7. whether the mapping status is `historical_compatibility`, `canonical_identity`, or `manual_review` with a reason code.

The current evidence supports only a **candidate manifest**, not final write authorization. In particular, `acct_0152`/`1131` must remain manual review until the absence of a canonical `1131` role and its cash lineage are explicitly resolved. Any duplicate role, conflicting lineage, stale fingerprint, or incomplete ownership evidence must remain ledger-inert.

## Safe transaction and rollback plan

The eventual isolated-database operation should:

1. acquire the existing business/version advisory lock;
2. verify the business, completed migration row, current fingerprint, and RLS context;
3. re-read and lock the candidate legacy/canonical rows;
4. validate the manifest and fail closed on any mismatch;
5. insert only immutable mapping rows with deterministic IDs and the existing uniqueness key;
6. leave ambiguous candidates as `manual_review` rather than mapping them;
7. re-read mappings, account IDs, journal lines, bank links, opening balances, and totals in the same verification procedure; and
8. commit only if all invariants hold.

Rollback must not delete or rewrite posted accounting history. If the manifest or post-write verification fails, the transaction must roll back before commit. After a committed remediation, any correction must be a separately audited successor/review operation; direct mutation of posted journal account IDs is prohibited.

## Stop conditions

Stop without writing if:

- the completed migration fingerprint is stale or inconsistent;
- any candidate has multiple plausible canonical roles;
- bank, reconciliation, opening-balance, or settlement lineage conflicts;
- a mapping would require changing a posted journal line;
- RLS/business scope cannot be proven; or
- the operation would require deleting, merging, or deactivating ledger rows.

## Next authorized action

Prepare an explicit mapping manifest and controlled remediation procedure for independent review. The next phase may authorize execution only after the manifest names every proposed row, status, role, reason code, validation query, and post-write invariant. Until then, the Expense browser financial workflow remains blocked and no mapping or financial data should be changed.

