# KYC-2F.0A — Refined D-Series Security Baseline

Status: REFINED — FINAL PRODUCT-OWNER APPROVAL REQUIRED

These eight D-series requirements were newly established under the current EazInvoice repository baseline because their original historical definitions could not be recovered. They are not represented as recovered historical requirements.

## Proposed requirements

| Case | Requirement and risk | Acceptance criteria |
|---|---|---|
| D01 | Only a server-authorized identity and explicitly authorized company context may create or mutate a case; client context and same-user company switching are not authority. | Frontend context, caller-controlled company IDs, unauthorized companies and same-group unauthorized companies are rejected; persisted ownership comes from trusted context. |
| D02 | KYC reads require both application authorization and PostgreSQL RLS authorization. | Authorized reads succeed; wrong user/company, spoofed transaction context and cross-company reads are denied through both service checks and restricted-role RLS. |
| D03 | Consent must remain valid at the serialized provider-event or finalization decision point. | Missing, expired and withdrawn consent fail closed; withdrawal racing with processing cannot commit approval using invalid consent; events remain auditable. |
| D04 | Invalidated or expired evidence cannot satisfy current verification, while retained historical evidence remains auditable. | Current eligibility excludes invalidated/expired evidence; invalidation metadata is retained; no invented retention duration is used; historical records are not silently deleted. |
| D07 | Concurrent finalization and evidence invalidation produce a deterministic, authorized outcome. | Real concurrent PostgreSQL transactions serialize; invalidation-before-finalization prevents approval; invalidation-after-commit does not rewrite append-only history and follows an explicitly approved review transition. |
| D08 | Provider-event, evidence, decision and case-state mutations are atomic per transaction boundary. | Failures injected before and after each write stage roll back all writes; no partial authoritative state remains; rollback and persisted-state assertions pass. |
| D09 | Decision history is append-only, actor-attributed and tenant-isolated. | Runtime UPDATE/DELETE is denied; actor, reason and timestamps are recorded; historical decisions remain readable only to authorized parties; cross-company audit reads fail. |
| D10 | Unauthorized, unsupported, replayed, contradictory and late transitions fail closed. | Closed cases cannot be reopened; replays are idempotent; contradictory outcomes cannot approve; unsupported/late callbacks produce a safe non-approval state. |

## Coverage and overlap review

The current repository already provides partial or related coverage for all eight areas through `kyc-persistence-service.js`, the KYC fixture RLS policies, service acceptance, concurrency acceptance and evidence acceptance. They must not be promoted automatically: the proposed cases require exact canonical assertions and persisted-state checks.

| D01 | A01, A04, A15, C09 | Existing trusted-context and cross-company checks; new contribution is same-user/group company-switch denial. |
| D02 | A02, A05, A15, C09 | Existing visibility checks; new contribution is explicit service-plus-RLS context-spoofing coverage. |
| D03 | C04, C05, C06 | Existing consent race coverage; new contribution is approval/finalization at the serialized decision point. |
| D04 | E02, E04, E05, E03 | Existing evidence controls; new contribution is current eligibility versus retained historical audit distinction. |
| D07 | C07, C08, C10 | Existing callback/finalization concurrency; new contribution is invalidation-versus-finalization ordering and post-commit policy. |
| D08 | C10, service S12 | Existing rollback checkpoints; new contribution is multi-stage provider/evidence/decision/case-state rollback. |
| D09 | D05, D06, service S14 | Existing append-only and history checks; new contribution is actor attribution and cross-company audit reads. |
| D10 | C01, C02, C03, C07, C09 | Existing replay/conflict/late-callback controls; new contribution is the complete unsupported-transition matrix. |

Any row whose additional contribution cannot be demonstrated independently must be marked DESIGN REVIEW REQUIRED rather than receive duplicate acceptance credit.

## PostgreSQL execution strategy

- Fresh disposable PostgreSQL 17 only.
- Separate broker/admin and restricted runtime pools.
- Real service methods through the shared Node.js harness.
- Trusted server authorization and transaction-local company context.
- FORCE RLS and restricted-role privilege verification.
- Independent connections for race cases and persisted final-state assertions.
- Sanitized SQLSTATE/error reporting and ownership-verified cleanup.

Offline tests alone cannot satisfy these requirements.

## Missing implementation and unresolved decisions

- D01: same-user/group-company authorization fixture and assertion may be missing.
- D02: context-spoofing assertion must prove service authorization cannot be bypassed by RLS settings.
- D03: serialized consent/finalization outcome needs explicit implementation confirmation.
- D04: product/legal retention treatment for historical evidence remains unresolved; no duration is proposed here.
- D07: product owner must approve the outcome when invalidation occurs after a committed decision.
- D08: multi-stage failure injection points are not yet established.
- D09: actor attribution and cross-company audit-read policy require confirmation.
- D10: unsupported-transition behavior must be explicitly approved before implementation.

## Proposed implementation sequence

1. Approve or revise the eight definitions and their acceptance criteria.
2. Produce an overlap matrix against the existing 45 cases.
3. Implement only approved gaps using the shared Node.js PostgreSQL harness.
4. Execute each case against disposable PostgreSQL 17 with RLS and restricted roles.
5. Re-run the complete 45-case matrix and preserve exact PASS/FAIL/BLOCKED accounting.

## Category C backlog — separate

`A03, A06–A14, A16` require application/security workflow analysis. They remain blocked pending separate design and implementation phases; this document does not redefine them.

## Category D backlog — separate

`B01–B05` remain external or policy-dependent. Provider authorization, consent/legal requirements, retention policy and production integration evidence must be resolved separately. Synthetic tests cannot substitute for those approvals.

## Proposed files for later implementation

- `docs/KYC-2F0-NEW-D-SERIES-SECURITY-BASELINE.md` — this approved-baseline candidate.
- `scripts/kyc-postgres-security-acceptance.mjs` — only after approval and exact case mapping.
- `scripts/lib/kyc-postgres-acceptance-harness.mjs` — reuse; no new runner planned.
- `apps/api/src/kyc-persistence-service.js` — only if an approved requirement exposes a genuine implementation gap.
- `tests/` — focused regression coverage for approved changes only.

## Approval table

| Case | Product-owner decision | Notes |
|---|---|---|
| D01 | PENDING | |
| D02 | PENDING | |
| D03 | PENDING | |
| D04 | PENDING | |
| D07 | PENDING | |
| D08 | PENDING | |
| D09 | PENDING | |
| D10 | PENDING | |

No D-series implementation is authorized by this proposal alone. Approval must cover the requirement wording, overlap distinction and unresolved decisions above.
