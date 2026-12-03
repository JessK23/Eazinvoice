# EazInvoice Consolidation — Gate 1 Integration Matrix

Status: comparison complete; no source integration performed.

## Source snapshots

| Source | Snapshot path | Review status |
|---|---|---|
| Main | `C:\Users\Jess\Documents\eazinvoice` | Destination baseline; preserve all current modifications |
| Identity review | `C:\Users\Jess\Documents\eazinvoice\phase1-identity-review\eazinvoice` | Available; security-focused comparison required |
| Android f471 | `C:\Users\Jess\Documents\eazinvoice\f471\eazinvoice` | Available; Android/UI review required |
| Accounting f90f | `C:\Users\Jess\Documents\eazinvoice\f90f\eazinvoice` | Available; accounting review required |
| Expense candidate | `C:\Users\Jess\Documents\eazinvoice\.codex\expense-release-candidate` | Existing candidate; contains extensive uncommitted security work |

Approximate non-generated file counts in copied snapshots: identity 445, Android 279, accounting 244. These counts exclude obvious `node_modules`, data, Gradle and test-result paths but are not a complete tracked/untracked classification.

## Integration decisions

| Package | Candidate source | Destination scope | Decision | Reason / required gate |
|---|---|---|---|---|
| Main accounting baseline | Main | Existing accounting and PostgreSQL modules | Preserve | Main contains newer expense/accounting commits and user modifications |
| Identity security | Identity review plus expense candidate | Auth/session/tenant files and focused tests | Manual merge required | `server.js`, `index.js`, `store.js` differ across all snapshots; security changes must not overwrite accounting behavior |
| OAuth acceptance | Expense candidate | `scripts/phase1-*`, focused tests, acceptance docs | Keep isolated initially | Broker is only partially integrated; Phase 1 remains PARTIAL |
| Company/tenant architecture | Expense candidate | Tenant broker, company provisioning, migrations, tests | Manual merge required | Requires compatibility review with main accounting and database authority |
| Year-end close | f90f committed work | Related service, migration 021, tests | Candidate for selective integration | Must verify migration ordering and financial compatibility |
| Android UX/commercial readiness | f471 committed work | Android app, selected docs/tests | Candidate for selective integration | Avoid stale Gradle/dependency configuration overwriting main |
| Payments/subscriptions | Main plus source snapshots | Payment, entitlement and provider modules | Preserve main first | No live payment services; compare before any change |
| Generated/runtime artifacts | All sources | None | Exclude | Caches, logs, temporary files, secrets, uploads and nested worktrees are not source integration inputs |

## Conflict hotspots

These files differ across the baseline and copied snapshots and require three-way/manual review:

- `apps/api/src/server.js`
- `apps/api/src/index.js`
- `apps/api/src/store.js`
- `apps/web/dashboard.js`
- `apps/web/dashboard.html`
- `package.json`
- `android/app/build.gradle`
- PostgreSQL/accounting modules

The SHA-256 prefixes confirm materially different versions of these files across the snapshots; no whole-file replacement is safe.

## Committed-history findings

- Main contains newer expense/accounting commits than the expense candidate.
- The identity branch contains `fix(auth): reject ambiguous user identities`.
- The Android snapshot contains the Android UX/commercial-readiness commit.
- The accounting snapshot contains the year-end-close/retained-earnings work.
- The expense candidate must not replace main wholesale.

## Required integration order

1. Create and verify an external recovery backup of all relevant source and uncommitted files.
2. Create an isolated integration branch/worktree; leave main untouched.
3. Establish the main accounting baseline and run its safe tests.
4. Integrate identity/security changes with manual conflict resolution.
5. Integrate company/tenant changes and review migration collisions.
6. Integrate year-end/accounting changes and verify financial tests.
7. Integrate Android changes separately.
8. Reconcile frontend, payment and entitlement changes.
9. Run focused offline verification after each package.
10. Present the candidate for a separate promotion approval into main.

## Exclusions

Do not integrate Gradle caches, `node_modules`, `.env` files, credentials, private keys, uploads, local databases, Docker artifacts, temporary scripts, logs, generated test results or nested `.git` directories.

## Current gate result

The integration matrix is complete, but implementation/promotion is not authorized by this step. The next safe action is creation and verification of the external backup and isolated integration workspace. Any security, accounting or migration conflict must remain an explicit approval gate.

## Package A/B execution update

Package A baseline was created at `C:\Users\Jess\Documents\EazInvoice-Consolidation-Integration\main-baseline`.

Dependencies were installed only in that isolated baseline with `npm ci` (139 packages added; npm reported 2 high and 2 critical advisories; no automatic audit fix was run).

Package B comparison found that the main baseline already contains the identity-resolution implementation and both identity tests. The identity snapshot's commit removes expense functionality from `index.js`, `server.js` and `store.js` relative to main, so whole-file integration was correctly rejected.

Focused identity tests were attempted in the isolated baseline but were BLOCKED before test execution because the filtered workspace excludes `node_modules` and Node could not resolve the `pg` dependency. No application assertion result was obtained. Dependency installation or copying requires a separate decision; no dependency or source files were changed.

## Additive acceptance/security staging update

Nineteen additive acceptance/security assets were staged into the isolated baseline without overwriting main source files. The dependency-free focused checks passed **31/31**. These checks cover broker replay/run/secret/state controls, database URL and manifest rejection, browser-process exit handling, cleanup ownership/order, BOM handling, manual-browser start behavior and runbook evidence.

The installed-dependency focused run produced 7 identity/authorization passes and 8 loopback HTTP failures due to sandbox `EACCES` on 127.0.0.1; these are environment-blocked, not application PASS results. The tenant gateway initially lacked `company-rbac.js`, `postgres-runtime-identity.js` and `tenant-authorization-broker.js`; those additive dependencies were restored in the isolated baseline only. The resulting identity and tenant-gateway suite passed **16/16**. No Docker operation or database access was performed.

## Package C/D comparison update

The year-end-close commit `8ca5879` and Android commit `f02f4a8` are not safe whole-tree package sources: each was created against a materially different application snapshot and produces large unrelated diffs in core API/web/mobile files. Main already contains the year-end-close service, migration 021 and related history, and already contains the Android readiness files in its current history. No package copy or overwrite was performed. Remaining differences require feature-level review rather than branch-wide integration.

The current safe promotion boundary is therefore: main's existing accounting, identity and Android history is preserved; the isolated baseline validates additive tenant/security dependencies; incomplete OAuth broker and acceptance wiring remain isolated and are not promoted into production application paths.

## Database integration branch update

The requested Git branch `eazinvoice/database-integration` is now active. The main project contains the candidate migration files `026–031`, the approved isolated `032`, the isolated canonical `033`, and `034_authoritative_sessions.sql`, plus `database/migration-manifest-026-034.json`. The blocked legacy `032` and `033` files were not copied.

Static manifest validation passed with 9 migrations present and 0 excluded migrations present. A pre-existing duplicate numeric prefix remains for migration 006; it was not introduced by this integration and must be handled by the existing migration runner's ordering/ledger policy before database execution. No database, Docker container, credential or production connection was used.

The migration runner was then corrected to consume the explicit manifest rather than scanning all SQL files. A fresh PostgreSQL 17 container applied all **35** manifest entries successfully, including both `006` files and the approved `032–034` migrations. Ledger verification passed after adding explicit marker mappings for the two capability migrations, and the disposable container was removed. No existing database was accessed.

Promotion into the main project remains gated until the typed tenant-authority changes and OAuth broker callback integration are reconciled against main's newer accounting implementation. This prevents moving an incomplete security layer into the authoritative folder.

Phase 1 remains PARTIAL. Production remains NO-GO.
