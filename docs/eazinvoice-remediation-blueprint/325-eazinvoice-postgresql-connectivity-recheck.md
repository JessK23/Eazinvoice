# EazInvoice PostgreSQL Connectivity Recheck

## Verdict

**BLOCKED — CODEX EXECUTION ENVIRONMENT DENIES LOCAL TCP ACCESS**

## Evidence from Codex

A direct Node TCP probe from the repository execution context to `127.0.0.1:5432` failed before PostgreSQL authentication:

```text
connect EACCES 127.0.0.1:5432
```

Because TCP connection establishment is denied, the PostgreSQL identity query could not run from this context. No password or database-authentication result was obtained.

## Comparison with Windows verification

The user independently verified that:

- Windows service `postgresql-x64-17` is running.
- `127.0.0.1:5432` is reachable from normal Windows PowerShell.

The repository test configuration remains correctly targeted at `eazinvoice_test` with role `eazinvoice_test_runtime`; no configuration was changed.

## Root cause

The failure is process/execution-environment specific: Codex's current sandbox denies local loopback TCP access, while the normal Windows environment can reach PostgreSQL. This is not a PostgreSQL password failure and not an Expense defect.

## Safety

- Read-only TCP diagnostic only.
- PostgreSQL identity query: not reached.
- Session bootstrap: not attempted.
- Expense operations: not attempted.
- Database writes: `0`.
- No firewall, service, database, source, Git, or deployment changes.

## Minimum corrective action

Run the non-mutating browser-session verification from an explicitly approved local execution context that can access Windows loopback, or grant the Codex process the required local TCP access. Do not alter PostgreSQL settings or begin financial acceptance until the identity query succeeds against `eazinvoice_test` as `eazinvoice_test_runtime`.
