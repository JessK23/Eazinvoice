# WP01 Unit05 — Proposed Authoritative Contract Recovery

Status: **PROPOSED — NOT APPROVED — NOT EXECUTABLE**

## Recovered authority

The complete individually enumerated contract is present at:

`docs/EAZINVOICE-WP01-U05-FK-CONTRACT-HISTORICAL-VERIFIED-V1.0.json`

SHA-256: `27EA2B64835D33123CBF158598E196EDD4A9F522110695B1FB80A22F7DEAA9B6`

The file contains eight present relationships, four expected-absent relationships, forty outgoing dependency objects, thirty-two incoming dependency objects, and thirty-two trigger-role objects. Its `unresolved_contract_fields` and live-verification classifications are retained; no runtime OIDs or deployed catalog facts are inferred.

## Evidence classification

| Evidence | Classification | Basis |
|---|---|---|
| 8 present / 4 absent identities | Source-backed contract | Historical contract JSON and migration/source references recorded in each relationship |
| 40 outgoing tuples | Source-backed symbolic expectation; live-unverified | Historical verified contract plus PostgreSQL 17.11 source investigation |
| 32 incoming tuples | Source-backed symbolic expectation; live-unverified | Historical verified contract plus internal RI-trigger source investigation |
| 32 trigger roles | Source-backed symbolic expectation; live-unverified | Historical verified contract and PostgreSQL REL_17_11 trigger source evidence |
| Actual deployed OIDs, nullability, index state and catalog rows | Live verification required | Explicit unresolved fields in the recovered contract |

## Reconciliation

The earlier six/4/4 result came from `docs/EAZINVOICE-WP01-U05-FK-CONTRACT-V1.0.json`, which is an incomplete contract artifact. The historical verified contract is the recovered expanded source and must not be silently replaced or treated as operational approval.

## Decision register

1. **U05-CONTRACT-01 — Contract authority:** use the historical verified JSON as the source for future implementation review; owner/independent acceptance approval remains required.
2. **U05-CATALOG-01 — Runtime identity:** resolve relation, attribute, index, operator, trigger and dependency OIDs only through a separately authorized read-only PostgreSQL catalog inspection.
3. **U05-ACTION-01 — Candidate implementation:** reconcile the candidate SQL against the recovered contract before any operational use; no SQL execution is authorized.
4. **U05-ARCHIVE-01 — Evidence package:** include the recovered contract, historical migrations, PostgreSQL source evidence and transitive validators in the next independent review archive.

## Protected requirements retained

The recovery preserves distinct `business_id` and `company_id` ownership, company-specific ledgers, inter-company commercial workflows without general cross-company ledger visibility, FIN-01 through FIN-32, and the candidate execution lockout.

No candidate SQL, numbered migration, manifest, database, role, grant, RLS policy or service was modified by this recovery.
