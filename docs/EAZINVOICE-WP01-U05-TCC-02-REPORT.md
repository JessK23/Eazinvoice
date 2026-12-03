# WP01-U05-TCC-02 report

Classification: `EAZINVOICE_BATCH_A3_WP01_U05_TCC02_PARTIAL`

The supplied consolidated evidence archive was verified before use: 291,951 bytes and SHA-256 `F1F91F148E1D5ECFBF6CD842D01F136D8CF2D7E6DEB38097EF532758DF5BCFEA`.

Corrected the four confirmed contract defects without modifying originating SQL:

1. Historical journal-line/journal relationship is now the single-column `journal_id → id` CASCADE FK.
2. Historical journal-line/account relationship is now the single-column `account_id → id` NO ACTION FK.
3. Reciprocal financial-event/journal relationship G is now recorded as `DEFERRABLE INITIALLY DEFERRED NOT VALID`.
4. Reciprocal journal/financial-event relationship H is now recorded as `DEFERRABLE INITIALLY DEFERRED NOT VALID`.

The contract continues to preserve exact operator arrays, dependency tuples, trigger roles, expected-absent legacy contracts and fail-closed conditions.

The TCC-02 audit package includes the recovered TCC-01 audit as evidence, but the current checkout does not contain the supplied consolidated archive's recovered Unit06 test source as a working-tree test. Therefore isolated 39/39 and 65/65 reproduction is not independently rerun here. The authoritative source snapshots and exact FirstUnpinnedObjectId evidence also require inclusion from the supplied archive before a COMPLETE classification. No database or operational action occurred.
