# KYC-2F.26M — Final Canonical D02 Runner Integration

## Result

**KYC-2F.26M PASS — external-isolated mode now invokes the migrated canonical D02 assertion module.**

No live database or Docker operation was performed.

## Integration changes

`scripts/kyc-postgres-security-acceptance.mjs` now imports and invokes:

- `createCanonicalD02Executor()`
- `runCanonicalD02Assertions()`

when, and only when, invoked with:

```text
--database-mode=external-isolated
```

The target is validated before executor creation. Runtime and broker pools remain separate. Results are emitted through the canonical summary path with redacted target metadata.

Legacy Docker mode remains separately selectable with `--database-mode=docker`; omitted mode still fails closed.

## Assertion preservation

All 11 migrated IDs remain connected:

`A01, A02, A04, A05, A15, C01, C02, D05, D06, E01, E03`

SQLSTATE expectations remain `23505` for duplicate-event rejection and `42501` for restricted decision mutation/direct-access rejection.

## Offline results

- Canonical assertion migration tests: PASS
- Executor tests: PASS
- Adapter, executor and runner wiring tests: **12/12 PASS**
- Syntax checks: PASS
- `git diff --check`: PASS; existing line-ending warnings only

Offline tests did not connect to PostgreSQL and do not constitute D02 runtime acceptance.

## Safety controls

External mode rejects missing or invalid target configuration, protected database names, production-like targets, cluster identity mismatch, `DATABASE_URL` fallback and Docker mode. It does not provision databases, create roles, execute migrations or delete clusters.

## Next phase

Authorize one fresh isolated PostgreSQL 17 environment and run the canonical runner in external-isolated mode. D02 remains unpromoted until the 11 assertions pass against that real environment.

Production automated KYC remains **NO-GO**.
