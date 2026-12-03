# Batch A1 Disposable PostgreSQL Acceptance Candidates

Non-executable preparation only. Every candidate requires an isolated PostgreSQL 17 authorization and a read-only preflight before any state-changing step.

1. Compile Units 01–08 against the actual baseline schema.
2. Inventory eight resources, 16 ownership columns, primary-key identities and types.
3. Verify eight canonical composite company/business targets and eight financial composite relationships.
4. Verify six composite unique targets and five company-specific duplicate predicates.
5. Verify the historical uniqueness replacement through exact `pg_constraint`, `pg_class`, `pg_index` and `pg_depend` evidence.
6. Verify all validation states and eight trigger attachments.
7. Run read-only Unit 04 audits and require zero blockers before activation.
8. Test same-company acceptance, cross-company rejection, invalid canonical company rejection, missing-parent rejection, nullable optional references, duplicate rejection, ownership mutation rejection and rollback.

Stop on any missing object, type mismatch, unexpected dependency, nonzero audit result, failed validation, untrusted role, or target-identity mismatch. Do not automatically apply, repair, backfill or mark any migration.
