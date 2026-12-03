# KYC-2F.26C — D02 Identity RLS Migration Rehearsal

## Status

**KYC-2F.26C BLOCKED — authorized isolated rehearsal unavailable.**

The retained disposable database `eazinvoice_kyc_test` must not be reset or overwritten, and the existing authorization covers no additional database, role or administrative resource. Applying migrations 022/032 to the retained database would violate the revised safety boundary. Therefore no migration or D02 runtime test was executed in this phase.

## Read-only migration findings

- `022_production_data_integrity_rls.sql` exists and adds business-context helpers, business ID preparation, broad tenant RLS and FORCE RLS policies.
- `032_tenant_authorization_isolated_candidate.sql` exists and adds `pgcrypto`, broker/runtime roles, capability-secret storage, capability issue/validation functions, grants and capability-based RLS.
- The previously identified dependency path remains:

  `001 → 003 → 004 → 005 → 006 → 011 → 012 → 022 → 025 → 032`

- Both migrations alter authorization state. 022 depends on compatible `business_id` relationships and existing identity/business tables. 032 additionally requires role/function/grant setup and must be run with administrative setup privileges, separate from runtime acceptance.

## Required next execution resource

A fresh disposable database is required to rehearse the chain without modifying the retained test database. Creating that database and any associated setup role was not authorized by this phase. No resource was created.

The next step requires explicit authorization for a uniquely named disposable database and the minimum setup privileges, or an approved isolated schema/rehearsal mechanism that does not reset `eazinvoice_kyc_test`.

## D02 acceptance status

Not executed in this phase. The following remain unverified:

- business-context access and missing-context denial;
- unauthorized and cross-company reads/writes;
- spoofed `business_id` rejection;
- capability scope, expiry and revocation;
- restricted-role and FORCE RLS enforcement;
- rollback and company-context audit assertions.

The prior identity baseline remains **9 PASS / 0 FAIL / 2 BLOCKED**. D02 must not be promoted.

## Strict online-KYC policy compatibility

The revised policy requires online authoritative verification and prohibits manual approval or exception overrides. The read-only repository audit found existing manual-review paths that are not compatible with that final policy if reachable in the automated KYC flow:

- API routes in `apps/api/src/server.js` under `/admin/kyc-review`;
- client methods in `apps/api/src/client.js`;
- administrative review UI in `apps/web/admin.js`;
- existing approval/rejection assertions in `tests/api.test.js`.

These paths were not modified or executed for production approval. They require a separate policy-alignment phase to ensure they cannot set automated KYC to verified, while preserving any separately approved legacy/manual workflow behavior during transition.

## D09 policy alignment

Under the revised policy, human attribution may remain audit metadata, but human actors cannot approve, override or substitute for online verification. The former company-scoped compliance-approval model is no longer required. Existing D09 attribution tests should be retained as audit-integrity tests and must not be interpreted as authorization for human KYC approval.

## Safety confirmation

- No migrations applied.
- No databases or roles created, deleted or reset.
- No original or production database writes.
- No RLS weakening or `BYPASSRLS` grant.
- No provider activation, KYC approval, authentication or financial changes.
- `git diff --check` produced no whitespace errors; only existing line-ending warnings.

## Recommended next phase

Obtain explicit authorization for one fresh disposable rehearsal database and the minimum setup role, then apply the chain and execute D02 with the restricted runtime role. Separately review the existing manual approval routes against the strict online-verification policy before any production KYC activation.
