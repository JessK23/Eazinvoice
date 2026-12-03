# EazInvoice End-to-End Process Audit and Master Architecture Alignment Protocol v1.0

## Purpose and authority

This protocol supplements, and does not replace, the approved EazInvoice architecture, FIN-01–FIN-32, migration safety controls, and checkpoint decisions. It is a review and evidence method; it is not authorization for database, migration, service, deployment, or production operations.

Every implementation assignment must review the complete affected process, including upstream and downstream steps, before and after the bounded change.

## Three-layer transition rule

Every audit must distinguish: (A) historical implementation/schema, (B) candidate transition implementation/schema, and (C) approved target architecture. Each defect must identify its layer, whether a candidate correction exists, whether it is implemented or only planned, its dependency sequence, assigned checkpoint, whether it blocks the current assignment or a later checkpoint, and the evidence required for acceptance.

## Required sequence

1. Identify authoritative architecture and policy references.
2. Map the complete business process and intended outcome.
3. Inspect application source, migrations, candidate SQL, schema, security controls, persistence, dependencies, and acceptance evidence.
4. Perform a pre-implementation alignment and gap audit.
5. Implement only corrections explicitly authorized for the assignment.
6. Perform a post-implementation end-to-end audit.
7. Run offline regression checks and distinguish source evidence from live verification.
8. Submit source-backed evidence, unresolved blockers, and independent-acceptance requirements.

## Required evidence dimensions

For every process stage record architecture requirement, FIN policy, source path and line range, inputs, outputs, authoritative record, ownership boundary, preceding/subsequent dependencies, implementation status, defect or gap, assigned checkpoint, acceptance evidence, and remaining blocker.

The classifications are: ALIGNED, PARTIALLY_ALIGNED, NOT_ALIGNED, NOT_IMPLEMENTED, DEFERRED_TO_APPROVED_CHECKPOINT, and BLOCKED_PENDING_OWNER_DECISION. Verification evidence is separately classified as SOURCE_VERIFIED, OFFLINE_TEST_VERIFIED, LIVE_VERIFICATION_REQUIRED, or INDEPENDENT_ACCEPTANCE_REQUIRED.

## Mandatory boundaries

Do not present offline source or mocked tests as PostgreSQL acceptance. Do not rewrite applied migrations, alter operational manifests, weaken RLS or role boundaries, change financial authority, or execute candidate SQL without a separate operational authorization. Preserve FIN-01–FIN-32, Batch A1 acceptance, Batch A2 PARTIAL status, Batch A3 PARTIAL status, and migration-safety lockout.
