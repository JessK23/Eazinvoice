# KYC-2F.25C — Local PostgreSQL Harness Adapter

## Result

- Harness adapter: **PASS** — existing acceptance scripts execute with `--database-mode=local-postgres`.
- KYC-2F.25 acceptance: **PARTIAL** — runtime evidence was obtained; two checks remain blocked.

## Environment and safety

- Database: `eazinvoice_kyc_test` (local disposable database)
- Runtime role: `eazinvoice_kyc_runtime`
- Runtime role: non-superuser, no CREATEDB, no CREATEROLE, no BYPASSRLS
- Docker: not used by local mode
- Original `eazinvoice` database and production services: not targeted
- Credentials: read from the protected local recovery file; no secrets are recorded here

The adapter verifies the exact approved database identity, local host, runtime-role restrictions, and KYC RLS/FORCE RLS state. It does not create or drop databases or roles and does not fall back to another database. Existing Docker behavior remains the default when the flag is absent.

## Adapter change

`scripts/lib/kyc-postgres-acceptance-harness.mjs` now supports:

```text
--database-mode=local-postgres
```

The existing acceptance scripts and service interface are reused; no second acceptance framework was created.

## Executed results

Commands used:

```text
node scripts/kyc-2f22a-runtime-acceptance.mjs --database-mode=local-postgres
node scripts/kyc-2f22b-runtime-security-acceptance.mjs --database-mode=local-postgres
node scripts/kyc-2f9-identity-acceptance.mjs --database-mode=local-postgres
```

Results:

- KYC-2F.22A: script status PASS; PAN persistence, progression, company isolation and persistence checks executed. The script’s `crossCompanyRead` summary was false, consistent with denial.
- KYC-2F.22B: **6/6 PASS** — persistence, cross-company denial, wrong-company finalization denial, consent withdrawal, rollback, and duplicate-event idempotency.
- Identity acceptance initial run: **8 PASS, 1 FAIL, 2 BLOCKED**.
  - D01 active/second-company/unauthorized/removed/missing-selection/persisted-owner: PASS.
  - D02 cross-company KYC read: PASS.
  - D09 automated attribution: PASS.
  - D09 human attribution: initial FAIL was caused by an incomplete fixture: approval was attempted without eligible evidence.
  - D02 identity-table RLS: BLOCKED — migrations 022/032 are outside the verified six-migration identity subset.
  - D09 compliance scope: BLOCKED — no approved company-scoped compliance authorization model exists.

Additional checks:

- `node --check scripts/lib/kyc-postgres-acceptance-harness.mjs`: PASS
- `npm run web:p22-check`: 32/32 PASS
- `node --test tests/company-kyc-navigation.test.js`: 2/2 PASS
- `git diff --check`: PASS (only existing line-ending warnings were reported)

### Corrective rerun

The identity fixture was corrected to persist eligible synthetic evidence before testing approval. The corrected result was **9 PASS, 0 FAIL, 2 BLOCKED**. Human attribution persisted as `HUMAN` with actor `id-a`, reason and timestamp.

## Remaining blockers

1. Establish whether migrations 022/032 can be safely included in a disposable identity fixture before claiming production-equivalent identity RLS.
2. Obtain a separately approved company-scoped compliance authorization model before testing D09 compliance scope.

The canonical matrix must not be promoted from these results automatically. Production automated KYC remains **NO-GO**.
