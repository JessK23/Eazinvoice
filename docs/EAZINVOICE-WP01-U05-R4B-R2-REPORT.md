# WP01-U05-R4B-R2 Relationship Contract Report

Classification: `EAZINVOICE_BATCH_A3_WP01_U05_R4B_R2_PARTIAL`

R2 changes: the Unit05 contract now contains eight independently declared present rows: six replacement relationships and two historical journal-line relationships. Four expected-absent names are checked in a separate lookup without filtering by `contype`. The unconditional NOT APPROVED lockout is preserved.

Offline verification:

- `node --test tests/a3-unit05-source.test.js`: 31 passed, 0 failed.
- `node --test tests/a3-r2c3-catalog-closure.test.js`: 39 passed, 0 failed.
- `git diff --check`: completed without errors.

Deferred by scope: exact outgoing dependency multisets, trigger-role identity verification, exact incoming dependency multisets, and integrated adversarial acceptance. No PostgreSQL behavior is claimed.
