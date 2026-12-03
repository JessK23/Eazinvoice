# KYC-2F.26G — Isolated PostgreSQL 17 D02 Acceptance

## Results

- Isolated PostgreSQL 17 cluster: **PASS**
- Migrations 001–032: **PASS**
- Synthetic D02 database assertions: **10/10 PASS**
- Canonical D02 application suite: **PARTIAL** — direct isolated SQL assertions passed, but the existing canonical runner was not connected to this temporary cluster.
- Production automated KYC: **NO-GO**

## Isolated environment

- Container: `eazinvoice-kyc-d02-pg17-20261104`
- Image: `postgres:17`
- Container ID recorded during execution: `c3394a5fddec`
- Database: `eazinvoice_kyc_d02_isolated`
- PostgreSQL major version: 17
- Storage: container-local disposable storage; no existing volume mounted
- Existing containers and original PostgreSQL cluster: not used

The disposable container was removed after testing. Cleanup was verified; no matching container remained.

## Migration results

All authorized migrations executed successfully:

```text
001  PASS
003  PASS
004  PASS
005  PASS
006_business_audit_events       PASS
006_compliance_engine_foundation PASS
011  PASS
012  PASS
022  PASS
025  PASS
032  PASS
```

Migration 032 created only the two authorized roles:

- `eazinvoice_tenant_runtime`
- `eazinvoice_tenant_broker`

Both were verified as non-superuser, `NOBYPASSRLS`, `NOCREATEDB`, `NOCREATEROLE`, `NOINHERIT`, and `NOREPLICATION`. No extra application roles were created.

## D02 synthetic PostgreSQL assertions

The following executed against real PostgreSQL 17 using synthetic identities and companies:

1. Valid Company A capability access: PASS.
2. Company B rows hidden from Company A: PASS.
3. Cross-company spoofed insert rejected with SQLSTATE `42501`: PASS.
4. Invalid capability returned zero visible rows: PASS.
5. Runtime direct identity-table access denied with SQLSTATE `42501`: PASS.
6. Unauthorized broker capability issuance rejected with SQLSTATE `P0001`: PASS.
7. Transaction-local capability context authorized the transaction: PASS.
8. Cleared context did not retain authorization: PASS.
9. Runtime and broker role restrictions verified: PASS.
10. Capability RLS policy and FORCE RLS state verified: PASS.

Observed protected tables included `eazinvoice_records`, `eazinvoice_businesses` and `eazinvoice_team_members`; RLS and FORCE RLS were enabled on each.

## Canonical acceptance qualification

The existing canonical harness remains configured for the previously provisioned local database and was not redirected by changing application configuration. Consequently, the 10 direct SQL assertions are supporting evidence, not automatic promotion of the canonical D02 case. A follow-up adapter or isolated-cluster runner is required to execute the canonical D02 cases through the existing acceptance framework.

## Regression results

- Web parity: **32/32 PASS**
- Workspace navigation: **2/2 PASS**
- Syntax checks: PASS
- `git diff --check`: PASS; existing line-ending warnings only

## Protection verification

- Original local PostgreSQL cluster: not connected.
- `eazinvoice`, `eazinvoice_kyc_test`, and `eazinvoice_kyc_rls_rehearsal`: not targeted.
- Render PostgreSQL and Supabase: not accessed.
- Application environment configuration: unchanged.
- Financial records, subscriptions and real KYC records: untouched.
- Live providers: not activated.

## Strict online-KYC policy

No manual approval, override, provider activation or production KYC change was introduced. Existing manual approval paths remain a separate KYC-2F.27A policy-alignment blocker.

## Files changed

- `docs/KYC-2F.26G-ISOLATED-PG17-D02-IDENTITY-RLS-ACCEPTANCE.md`

No application, migration or protected database files were modified.

## Remaining blocker

Connect the canonical D02 runner to an explicitly isolated PostgreSQL 17 target, without changing protected application configuration, then rerun the canonical D02 cases. The direct database evidence is encouraging but does not by itself close the canonical acceptance gate.
