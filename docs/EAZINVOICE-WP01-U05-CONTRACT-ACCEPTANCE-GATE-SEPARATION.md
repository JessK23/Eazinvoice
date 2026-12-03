# WP01 Unit05 — Contract Acceptance Gate Separation

## Decision register

| Gate | Decision | Supporting evidence | Genuine blockers | Next authorization required |
|---|---|---|---|---|
| A — Offline contract | **ACCEPTABLE WITH SPECIFIC CONDITIONS** | Historical verified contract SHA `27EA2B64835D33123CBF158598E196EDD4A9F522110695B1FB80A22F7DEAA9B6`; independently enumerated 8/4/40/32/32 declarations; no duplicates; all listed source paths resolve | Owner approval is not yet recorded; runtime OIDs, deployed catalog state and live enforcement remain unverified | Owner may approve this artifact as the fixed offline expected-state baseline only |
| B — Candidate implementation | **PARTIAL / NOT ACCEPTABLE FOR EXECUTION** | Independent review SHA `4212889CB2EAADCD196CAC54342C01CC86C2B4B00BEEAEE52C47A649F3FC1A`; current candidate derives expected dependency data from observed catalog values and uses aggregate trigger selection | Fixed 40/32/32 contract is not individually enforced by the candidate; verifier remains incomplete | Separate repository-only implementation reconciliation authorization |
| C — Live runtime | **NOT EXECUTED** | No PostgreSQL connection or catalog query performed | Actual OIDs, dependency rows, trigger state, index/constraint enforcement, ownership/security properties and deployed protected-reference behavior | Separate, explicitly scoped read-only PostgreSQL authorization |

## Gate A findings

No contract-level contradiction was identified in the completed review. The recovered contract is independent of the current candidate and uses symbolic identities for environment-specific objects. Its unresolved fields are explicitly marked as live requirements rather than hidden assumptions. It is consistent with the approved distinction between `business_id` and `company_id`, company-specific ledgers, inter-company commercial workflows, journal/event lineage, immutability and reversal-based correction, and FIN-01 through FIN-32.

The contract is therefore eligible for owner approval **with the conditions that it remains proposed until approved, remains non-executable, and does not authorize candidate reconciliation, SQL execution, deployment or Stage 3**.

## Proposed owner approval statement

> I approve `docs/EAZINVOICE-WP01-U05-FK-CONTRACT-HISTORICAL-VERIFIED-V1.0.json` at SHA-256 `27EA2B64835D33123CBF158598E196EDD4A9F522110695B1FB80A22F7DEAA9B6` as the fixed offline expected-state baseline for subsequent Unit05 candidate reconciliation. This approval does not approve the candidate SQL, authorize PostgreSQL access or SQL execution, waive live verification, alter FIN-01–FIN-32, or authorize Stage 3.

## Subsequent reconciliation scope

The next separately authorized repository task may bind the candidate SQL and verifier to the approved fixed contract, including individual relationship, operator, dependency and trigger-role semantics, mutation rejection, and protected-reference evidence. It must preserve the unconditional execution lockout. Live PostgreSQL verification remains a separate gate.

Overall WP01 Unit05 status remains **PARTIAL**. Stage 3 remains **NO-GO**.
