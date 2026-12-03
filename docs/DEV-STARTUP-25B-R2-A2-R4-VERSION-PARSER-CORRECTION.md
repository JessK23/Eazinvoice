# DEV-STARTUP-25B-R2-A2-R4 — Version Parser Correction

## Root cause

The R3 wrapper used a substring check requiring `PostgreSQL\s+17\.`. The
actual PostgreSQL client output is `psql (PostgreSQL) 17.11`, so the required
`psql (PostgreSQL)` text and parentheses caused a valid PostgreSQL 17 client to
be rejected.

## Correction

`docs/dev-startup-25b-r2a-inventory.ps1` now accepts exactly one output line
matching:

```text
^psql \(PostgreSQL\) 17\.\d+$
```

This accepts PostgreSQL 17.x only and rejects other major versions, missing
patch versions, trailing text, empty output and additional output lines.

The wrapper's identity, endpoint, role, membership, read-only, checksum,
ambient-configuration, evidence-directory and execution-order controls are
unchanged.

## Exact code change

```powershell
function Test-PostgreSql17VersionOutput {
    param([object[]]$Output)
    if ($null -eq $Output -or $Output.Count -ne 1) { return $false }
    return ([string]$Output[0]) -match '^psql \(PostgreSQL\) 17\.\d+$'
}
if ($psqlVersionExitCode -ne 0 -or -not (Test-PostgreSql17VersionOutput -Output $psqlVersionOutput)) {
    throw 'The explicitly approved psql.exe is not verified as PostgreSQL 17.x.'
}
```

## Offline test results

`tests/dev-startup-25b-r2a-version-parser.test.js` tests accepted 17.0, 17.11
and 17.12 output, and rejects 16.11, 18.0, bare 17, trailing text, empty,
malformed and multiline output. The test reads the wrapper source and never
invokes the wrapper, psql or PostgreSQL.

## Integrity

R3 SQL files remain unchanged:

- Identity SQL: `167E99912AE4D7A28FA9B987AD7F6D9325B2BFB78558FA1CC366F440CD40E901`
- Inventory SQL: `2D1D410634F39411D1AFD68922F787CF80B7927D39347C9AE794590FF7211EEF`

The corrected wrapper is an R4 candidate and requires independent checksum
review before any live use. R3 authorization must not be reused automatically.
