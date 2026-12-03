# WP01 Unit05 R6 Final Semantic Acceptance Report

## Scope and result

Repository-only review. No PostgreSQL connection, SQL execution, migration execution, or operational change occurred.

The candidate remains byte-for-byte unchanged (`E2787AD7B5395349C9872DF92C8CDD58CCC51CA2416D00C745D779A40DDA44FF`) and the approved contract remains unchanged (`27EA2B64835D33123CBF158598E196EDD4A9F522110695B1FB80A22F7DEAA9B6`).

## Gate decisions

| Gate | Decision | Evidence |
|---|---|---|
| A — historical contract | CONDITIONAL RETAIN | `docs/EAZINVOICE-WP01-U05-FK-CONTRACT-HISTORICAL-VERIFIED-V1.0.json`; no contradiction found offline |
| B — offline implementation | PARTIAL | 189/189 Unit05 and 39/39 cumulative tests pass, but independent PostgreSQL release provenance and live catalog verification remain unavailable; individual semantic registers record these limits |
| C — live PostgreSQL | NOT EXECUTED | prohibited by authorization |
| Stage 3 | NO-GO | operational execution remains locked out |

## Verified source-level controls

`scripts/a3-unit05-source-verifier.mjs` parses executable relationship, outgoing, trigger-role and incoming-dependency declarations; validates ordered identities and multiplicity; rejects missing, unexpected, duplicate and substituted rows; and preserves the unconditional `A3 candidate is NOT APPROVED` exception in the candidate SQL. The approved contract is read independently by `scripts/a3-unit05-contract-compiler.mjs`.

The verifier tests reject the required adversarial mutations, including count-preserving substitutions, duplicate trigger roles, unsupported partitioned structures, filtered inventories and lockout removal. These are offline source claims, not live catalog claims.

## Remaining mandatory limitations

1. The local PostgreSQL source snapshot records `REL_17_11` and commit `083ac033419f690758508e08c1736089384bbee8`, but external release provenance was not independently established.
2. The complete historical migration chain and deployed catalog state were not established.
3. Actual relation, index, dependency and trigger identities remain unverified against PostgreSQL.
4. FIN-01–FIN-32 reconciliation distinguishes Unit05 applicability from requirements owned by other units or operational integration; it does not claim Unit05 implements the entire financial policy.

## Offline commands

`node --test tests/a3-unit05-source.test.js` — 189 passed, 0 failed.

`node --test tests/a3-r2c3-catalog-closure.test.js` — 39 passed, 0 failed.

`node --check scripts/a3-unit05-source-verifier.mjs` — exit 0.

`node --check scripts/a3-unit05-contract-compiler.mjs` — exit 0.

`git diff --check` — exit 0; existing line-ending warnings only.
