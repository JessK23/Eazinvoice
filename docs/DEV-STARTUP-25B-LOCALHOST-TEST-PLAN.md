# DEV-STARTUP-25B — Secure Localhost Test Plan

Planning only. No stage below is authorized by this document.

## Stage 1 — PostgreSQL verification

After separate R2-A2 approval, verify the approved role inventory and preserve
the evidence. Identify remaining prerequisites for the dedicated development
database, startup-read role, global-state role and tenant-runtime role. Do not
repair or provision from inspection output.

## Stage 2 — Secure localhost startup

Configure only ignored local variables for the explicitly named restricted
connections. Run the repository's secure preflight and verify exact database,
role and migration-ledger identity. Start the API only after all mandatory
startup dependencies pass; verify frontend access separately. Do not use
`DATABASE_URL` fallback or Recovery credentials.

## Stage 3 — Automated testing

Repository commands currently include:

- `npm test` — Node test suite (`tests/*.test.js`)
- `npm run lint` — Node syntax checks for listed API, web and database scripts
- `npm run db:check` / `npm run db:verify-schema` — database-dependent checks;
  run only against a separately approved disposable database
- `npm run web:e2e` — Playwright browser tests
- `npm run web:e2e:live` and `npm run web:e2e:postgres` — live/browser database
  suites requiring separate approval

Relevant present test areas include secure startup, pool separation,
authorization contracts, company data-plane authorization, accounting,
payments, subscriptions, KYC, session lifecycle, migration contracts and
diagnostic-server isolation. Test results must distinguish offline tests from
live PostgreSQL/RLS evidence.

Missing or incomplete live coverage must be recorded separately, especially
cross-company RLS denial, transaction-context cleanup, payment integrity and
role privilege enforcement.

## Stage 4 — End-to-end functional testing

Use only features demonstrated by source and registered routes. Build a matrix
for registration/login, company selection, customer/vendor flows, invoice
creation and viewing, payments, accounting, subscription/seat permissions and
team-member controls. Each case records authorization context, company, role,
expected result and evidence. Unsupported or unimplemented features are
marked NOT IMPLEMENTED, not PASS.

## Stage 5 — Defect remediation

For every failure, preserve the original evidence, classify security,
functional or environmental cause, make the smallest reviewed correction,
run focused tests, then rerun the applicable full regression. Never weaken
RLS, capability checks, role verification, fail-closed startup or financial
transaction semantics to make a test pass.

## Stage 6 — GitHub readiness

Review `git status` and the complete diff, exclude credentials, environment
files, temporary evidence and generated artifacts, run secret scans and the
full applicable regression, and verify the intended branch and commit scope.
Commit and push require separate explicit user approval. No commit or push is
authorized by this plan.
