# EazInvoice Acceptance Baseline V3 — Scope Reconciliation (PROPOSED)

## Status

V3 is a proposal only. V2 and its external backup remain unchanged. No database, application, migration or runtime execution was performed.

## Preserved V2 controls

- V2 source and external backup SHA-256: `88F4D3F42BE0D24CEE0DC2C9A0D0478826F3B72C54E513209DF452738821A9C8`.
- Repository identity, branch, HEAD, existing V2 file entries, migration ordering/hashes, selected 032/033 entries, exclusion rules and unresolved-review list are preserved.
- The existing verifier and focused tests are unchanged.

## Proposed closed scope

`scope_roots`: `apps/api/src`, `apps/web`, `scripts`, `tests`, `database/migrations`.

Authorized post-snapshot exceptions (exactly two): `scripts/verify-acceptance-baseline.mjs`, `tests/acceptance-baseline-verifier.test.mjs`.

## Additional-file reconciliation

The inventory found 181 files under the five approved roots relative to V2:

| Classification | Count | Handling |
|---|---:|---|
| INCLUDE | 175 | Added to V3 with current SHA-256 and tracking status |
| EXCLUDE | 6 | Excluded by new V3 artifact rules: `*.bak`, `*.new`, `*.part*` |
| REVIEW_REQUIRED | 0 | No additional file required a manual review classification |

Excluded files:

- `apps/api/src/server.js.bak`
- `apps/api/src/store.js.bak`
- `apps/api/src/store.js.new`
- `apps/api/src/store.js.part1`
- `apps/api/src/store.js.part2`
- `apps/web/auth.html.bak`

Existing architectural review items remain in `unresolved_review`. Sensitive/generated paths continue to be governed by the preserved exclusion rules.

## Totals

- V2 included files preserved: 296
- Additional included files: 175
- Proposed V3 included files: 471
- Migrations preserved: 45
- Scope roots: 5
- Authorized post-snapshot files: 2

## Integrity and limitations

V3 preserves the V2 migration manifest hash and ordered migration records, including both 006 entries and selected 032/033 candidates. The existing verifier is V2-path-bound and was not modified; V3 is not frozen or runtime-accepted.

No PostgreSQL, Render, GitHub, application runtime, migrations or tests were executed for this proposal. Production remains NO-GO.

