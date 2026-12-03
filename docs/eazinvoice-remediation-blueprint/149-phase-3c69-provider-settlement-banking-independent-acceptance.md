# Phase 3.69 — Independent Provider Settlement Banking Reconciliation Acceptance

## Verdict

**READY TO COMMIT — LIVE POSTGRESQL VERIFICATION OUTSTANDING**

The Phase 3.68 candidate conforms to the existing Banking authority. It projects only the actual-bank line from an authoritative posted `provider_settlement` journal and reuses the existing explicit match/unmatch path. No accounting mutation was found in the reconciliation flow.

## Baseline and candidate boundary

```text
branch       main
HEAD         4bdc24b5eaf8658da139ecf98d98f3cd0ad57446
origin/main  4bdc24b5eaf8658da139ecf98d98f3cd0ad57446
```

The staging index is empty. The independently reviewed candidate files are:

- `apps/api/src/bank-reconciliation-service.js`
- `tests/provider-settlement-banking.test.js`
- `docs/eazinvoice-remediation-blueprint/148-phase-3c68-provider-settlement-banking-reconciliation-linkage-report.md`

No unrelated implementation change was identified. The Android modification and unrelated untracked artifacts remain outside this candidate.

## Posted journal authority

The projection filters for posted accounting journals and the requested actual-bank ledger account. It does not project drafts, unposted settlements, evidence-only tax documents, clearing-only lines, fee-only lines, GST-only lines, or other journal lines from the settlement journal.

The provider settlement record is resolved by the journal source ID and remains business-scoped. The bank account's ledger mapping supplies the bank-account authority.

## Net payout economics

The projected amount is derived from the actual posted bank journal line. It is not recalculated from `grossAmount`, provider fee, GST, or clearing values. The focused test confirms a ₹10,000 gross / ₹200 fee settlement projects exactly ₹9,800 as one money-in Banking candidate.

The implementation preserves the existing signed debit/credit direction calculation and exact minor-unit comparison used by Banking matching. Existing suggestion and confirmation paths require compatible direction, currency, and exact amount; gross-versus-net matching therefore fails closed.

Zero-tax and GST-bearing settlement journals use the same projection rule: only the actual-bank line is visible. Provider fee, Input GST, and `1110` lines remain excluded.

## Projection identity and duplication

The identity is derived from the authoritative journal lineage: `sourceType`, `sourceId`, `journalId`, and `journalLineId`. It is deterministic, stable across repeated reconstruction, and distinct from ordinary payment/manual source types. No random projection record is created.

Repeated projection returns the same journal-line identity and does not append a duplicate Banking transaction. Existing matching uniqueness rejects a second match for the same statement line or internal source transaction.

## Match and unmatch authority

The production API resolves workspace/business access before invoking match or unmatch. The store path then validates:

- statement line and bank-account identity;
- business/tenant scope;
- exact internal candidate identity;
- compatible currency and direction;
- exact one-to-one amount; and
- duplicate match state.

Unmatch marks only the reconciliation match as unmatched and refreshes statement-line reconciliation state. It preserves the statement evidence, internal projection identity, provider settlement, journal, journal lines, settlement accounting status, and all financial balances.

The focused test compares accounting journals and journal lines before and after match/unmatch and confirms they are unchanged.

## Persistence and concurrency

Repository inspection confirms reconciliation matches are persisted through the existing Banking state authority and projection is reconstructed from persisted journal/provider-settlement state. However, live PostgreSQL persistence/reload and multi-process race behavior could not be executed in this environment.

The configured verifier targets:

```text
postgres://postgres:***@localhost:5432/eazinvoice
```

Both `::1:5432` and `127.0.0.1:5432` returned Windows `EACCES`. Therefore live persistence, restart recovery, and cross-process match/unmatch concurrency are **UNVERIFIED**, not passed.

The repository-level one-process tests establish structural duplicate protection but do not prove production multi-process serialization.

## Verification results

Focused and relevant Banking/settlement/GST tests:

```text
46 passed, 0 failed, 0 skipped
```

The suite included actual projection and match/unmatch paths, zero-tax settlement, stable reconstruction, unposted exclusion, provider settlement accounting, provider tax evidence, and existing Banking Web regressions.

Lint: passed.

Build syntax checks: passed.

`git diff --check`: passed; only the known LF/CRLF warning for the dirty Android file and candidate source was emitted.

PostgreSQL state verification: **BLOCKED — EACCES**.

PostgreSQL report verification: **BLOCKED — EACCES**.

## Acceptance decision

No material code-level defect was found in the Phase 3.68 boundary. The projection uses the correct posted journal authority and net bank economics; match/unmatch remains reconciliation-only; duplicate and tenant/bank/currency/amount/direction protections are preserved.

The exact implementation boundary approved for commit is the three candidate files listed above. Report 149 is an acceptance report and is not part of that approved implementation boundary unless separately authorized.

No staging, commit, push, deployment, or production change was performed.
