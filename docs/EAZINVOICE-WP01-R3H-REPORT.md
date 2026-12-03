# EazInvoice WP01-R3H — Exact Contract and Source-to-Source Verification

Status: `EAZINVOICE_BATCH_A3_WP01_R3H_UNIT06_PARTIAL`

Implemented repository-only corrections:

- Unit06 now declares ten aliases: separate expected child and parent type arrays, target index and state fields.
- The six company/business relationships now target the canonical `company_parent_pair_uq` constraint/backing index defined by the canonical company schema.
- Child and parent relation OIDs are resolved independently; exact `conrelid`, `confrelid`, ordered columns, expected types, target `conindid`, index parent, actions, match and deferrability are checked.
- Post-validation uses individually named checks rather than aggregate `LIKE`/count acceptance.
- Application trigger lookup includes expected public relation, exact function identity and catalog properties.
- Source-to-source validation consumes Unit01, Unit02 and canonical-company fixtures in the focused test.
- The unconditional execution lockout remains before validation.

Evidence: [source-to-source matrix](EAZINVOICE-WP01-R3H-SOURCE-TO-SOURCE-MATRIX.md).

Offline results:

- Focused Unit06/source comparison tests: 6 passed, 0 failed.
- Applicable suite: 323 passed, 0 failed.
- `git diff --check`: no whitespace errors; existing line-ending warnings only.

Remaining limitation: the pre- and post-validation phases share the same declared source contract conceptually but are not yet implemented as one literal reusable PL/pgSQL phase loop; generated PostgreSQL internal FK-trigger identity and all catalog facts remain live-unverified. Therefore this is PARTIAL, not READY. No PostgreSQL connection, SQL execution, migration, service or production operation occurred.
