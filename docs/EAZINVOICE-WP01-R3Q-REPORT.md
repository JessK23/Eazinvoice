# EazInvoice WP01-R3Q Report

Classification: `EAZINVOICE_BATCH_A3_WP01_R3Q_UNIT06_OFFLINE_READY`

Completed:

- Corrected PostgreSQL 17 AFTER ROW masks to 5, 17, 17 and 9.
- Added `tgconstrrelid` opposite-relation enforcement.
- Restricted relation resolution to ordinary, non-partition relations.
- Preserved exact role cardinality, function identity, event, enabled/internal and deferral checks.
- Added named mask, orientation and unsupported-structure mutation tests.
- Updated descriptor hash: `0B3F91B950EED3A77B4B83F5604623123101F81E22C64BB6206B1B07067C0D40`.

Tests: focused 23/23; applicable offline suite 340/340; `git diff --check` had no errors, with existing line-ending warnings only.

No PostgreSQL connection or operational action occurred. Generated catalog identities, deployed state, historical data and runtime behavior remain live-only verification gates.
