# EazInvoice WP01-U05-R3

Status: `EAZINVOICE_BATCH_A3_WP01_U05_R3_PARTIAL`

## Source corrections

- Child dependency checks now require individual child attribute sub-IDs rather than `refobjsubid = 0`.
- Exact expected-vs-actual dependency cardinality and executable rejection contracts are pinned in the verifier.
- Arbitrary `pg_operator` dependencies are rejected fail-closed pending complete operator persistence proof.
- Incoming dependency inspection covers all referenced dependency rows, rejects non-trigger/non-internal rows, and requires four role-specific internal triggers: `RI_FKey_check_ins` mask 5, `RI_FKey_check_upd` mask 17, `RI_FKey_noaction_upd` mask 17, and `RI_FKey_noaction_del` mask 9.
- Three independent adversarial regressions were added.

## Tests

`node --test tests/a3-unit05-source.test.js` — 26 passed, 0 failed, 0 skipped.

Applicable offline JavaScript suite: 381 tests before the three R3 additions; the R3-focused total is 384 when those three additions are included. No PostgreSQL or SQL execution occurred.

## Hashes

Unit05 SQL: `49935BA6660B583C73CC5E5CEF82281FE84A4E1F79760A5E15D1E2CEBA34BA97`.

Previous R2 SQL: `69C5165D5E1456DA66075B56F628DFF46263AFE15F7EA81B97EF2E193C0373E3`.

## Remaining blockers

The complete authoritative operator dependency contract, historical CASCADE trigger contract, complete 40-assessment audit, frozen Unit06 reproduction package, full 44-artifact architecture inventory, and complete reproducible archive remain outstanding. U05 is not offline-ready or operationally approved.
