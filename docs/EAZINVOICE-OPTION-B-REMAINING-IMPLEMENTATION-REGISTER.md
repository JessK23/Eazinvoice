# Remaining Implementation Register — Gate 2B-A

| Severity | Defect | Evidence | Blocks |
|---|---|---|---|
| Critical | Historical baseline and manifest provenance unresolved | Dirty-worktree reconciliation; modified manifest and untracked numbered migrations | Final packaging, migration safety, PostgreSQL execution |
| Critical | Corrected candidate SQL remains non-approved and requires PostgreSQL compilation/authority review | R3 adds concrete user/company KYC tables and lifecycle mutators, but RLS, trusted authority and baseline compatibility remain unverified | Final candidate packaging |
| Critical | 027/032/039/042 remain incompatible | Numbered migration source and disposition register | Migration execution, operational startup |
| High | Actual PostgreSQL composite constraints, RLS/FORCE RLS and role privileges unverified | No live inspection in this gate | PostgreSQL execution |
| High | Capability cryptographic authenticity, durable replay/revocation and session binding not operationally integrated | Phase 2B.3 contract uses injected verifier/replay store | Application activation |
| High | Transaction contract is mocked and does not prove pool destruction/cancellation semantics | `canonical-transaction-integration-contract.js` | Operational application |
| High | 042/052 historical KYC remains business-scoped and requires reconciliation | Historical migration source; R3 candidate is isolated and does not rewrite history | Company KYC activation |
| Medium | Seat reservation concurrency and authoritative billing reconciliation remain design-only | Phase 2B.2 draft/tests | Team-member production behavior |
| Medium | Provider callback authenticity/staleness and document storage controls remain contracts | Phase 2B.5 artifacts | KYC/provider activation |
| Critical | Complete company ownership compatibility was not represented as one source-reconciled candidate unit | R4.3.2-D ownership inventory and guarded structural candidate | Historical mapping, constraints and corrected RLS activation |
| High | Historical ownership audit has not run and no company owner may be inferred | R4.3.2-D read-only audit candidate | Any non-null ownership enforcement |
| Critical | Checkpoint 1 source inventory exposes unresolved table/column compatibility and incomplete composite constraints | `EAZINVOICE-OPTION-B-GATE-2B-A-CIR-CHECKPOINT-1-REPORT.md` | Final ownership enforcement and corrected RLS |

Minimum next bounded task: complete a source-only SQL completeness reconciliation and produce corrected draft units with explicit object definitions, without registering or executing them.
