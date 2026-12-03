# DEV-STARTUP-25B-R2-A2-R4 — Execution-Contract Review

## Scope

Reviewed the R4 wrapper, both approved SQL files, the R4 correction report and
the final authorization request. No operational wrapper, PostgreSQL connection,
SQL, PowerShell, application or migration operation was performed.

## Verified hashes

| File | SHA-256 | Result |
|---|---|---|
| `docs/dev-startup-25b-r2a-inventory.ps1` | `3CEF0B4294B5E8012C52F9DB70BEF74D0D89510CBE26694C9AC7276241556450` | PASS |
| `docs/dev-startup-25b-r2a-identity.sql` | `167E99912AE4D7A28FA9B987AD7F6D9325B2BFB78558FA1CC366F440CD40E901` | PASS |
| `docs/dev-startup-25b-r2a-inventory.sql` | `2D1D410634F39411D1AFD68922F787CF80B7927D39347C9AE794590FF7211EEF` | PASS |

## Client invocation and restrictions

The wrapper requires the explicit `-PsqlPath` parameter, resolves that exact
path and rejects a mismatch. It invokes `--version` and accepts only one line
matching the PostgreSQL 17.x client format. It passes fixed host `127.0.0.1`,
port `5432`, database `postgres` and the explicitly supplied inspection role.
It rejects ambient libpq variables, privileged/fallback role names and does
not retry after failure. `ON_ERROR_STOP=1` is supplied and `$LASTEXITCODE` is
checked immediately after each psql invocation.

The executable hash is an external pre-execution authorization check rather
than an internal wrapper check. This is acceptable only when the approved
preflight is performed against the exact authorized path before execution.

## Read-only session behavior

Each psql invocation supplies `SET SESSION CHARACTERISTICS AS TRANSACTION READ
ONLY` before its `--file` argument. The SQL file then independently begins a
`BEGIN READ ONLY` transaction and commits it. The identity SQL and inventory
SQL therefore each establish their own transaction boundary; they do not rely
only on the session setting.

`ON_ERROR_STOP=1`, SQL transaction failure and immediate process-exit checking
prevent the inventory invocation from starting after identity failure. SQL
files contain no application-data queries or writes. The wrapper uses separate
psql sessions for identity and inventory.

## Execution sequence

Identity preflight is invoked first. Only a zero exit code allows the second
inventory invocation. Both sessions independently validate endpoint, version,
`session_user`, `current_user`, role attributes and memberships. The inventory
then collects only the approved catalog evidence.

## Evidence and error handling

The evidence directory is created only after checksum and configuration checks
and is rejected if it already exists. stdout and stderr are written to separate
files. Failure evidence remains available because the wrapper does not delete
the directory after an error. No password or connection string is printed by
the wrapper.

## Offline validation

The focused R4 parser test passed **3/3**. It verifies accepted 17.0, 17.11
and 17.12 output and rejects other major versions, malformed, empty, trailing
and multiline output. No operational entry point was invoked.

## Limitations

Live authentication, catalog visibility, role attributes, memberships,
ownership and effective privileges remain unverified until the separately
authorized inspection. The wrapper's executable checksum and authorization
package checksum must also be verified by the pre-execution procedure.

## Decision

`DEV_STARTUP_25B_R2A2_R4_EXECUTION_CONTRACT_PASS`

The reviewed contract is source-ready for a fresh, explicit live-inspection
authorization. This review does not authorize execution.
