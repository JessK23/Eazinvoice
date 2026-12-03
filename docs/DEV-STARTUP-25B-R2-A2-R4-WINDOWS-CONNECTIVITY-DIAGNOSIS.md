# DEV-STARTUP-25B-R2-A2-R4 — Windows Connectivity Diagnosis

## Scope

Read-only local diagnostics were performed for `127.0.0.1:5432`. No TCP
connection probe, psql connection, service change, firewall change or network
configuration change was attempted.

## Findings

### PostgreSQL service and process

The Windows CIM service query was unavailable because the client lacked access
to the CIM resource. Therefore service existence, state, executable path and
service account are **NOT VERIFIED**. A read-only process query found no
visible `postgres` process.

### TCP listener

`Get-NetTCPConnection -LocalPort 5432 -State Listen` returned no listener.
`netstat -ano` returned no `:5432` listener entry. This establishes that no
listener was visible to the diagnostic context at the time of inspection; it
does not prove why the listener is absent.

### Excluded ports

The permitted `netsh.exe interface ipv4 show excludedportrange protocol=tcp`
query was attempted, but this environment reported that the command was not
available. Excluded-port status is **NOT VERIFIED**.

### Firewall

Firewall profile and rule cmdlets did not return usable data in this
restricted diagnostic context. No blocking rule was confirmed or ruled out.

### Endpoint security

The SecurityCenter2 CIM query was unavailable because CIM access was denied or
unavailable. No endpoint-filtering product was identified.

### PostgreSQL configuration

The standard PostgreSQL 17 configuration files were readable:

- `C:\Program Files\PostgreSQL\17\data\postgresql.conf` exists.
- `C:\Program Files\PostgreSQL\17\data\pg_hba.conf` exists.
- `listen_addresses = '*'` is configured.
- `port = 5432` is configured.
- A `postmaster.pid` file exists, but no visible postgres process was found.

The active `hba_file` setting was not explicitly present in the inspected
configuration lines. No credentials were read.

## Interpretation

The strongest evidence is absence of a visible PostgreSQL process and TCP
listener on port 5432. The most likely explanation is that PostgreSQL is not
currently running or is not listening on 5432, but this remains **unconfirmed**
because service and process inspection were restricted. A stale
`postmaster.pid` is also possible; it must not be removed without separate
operator review.

The prior WSAEACCES/10013 error cannot be conclusively attributed to firewall,
port exclusion or endpoint security from this diagnostic context. No port
ownership conflict was observed.

## Minimum corrective action

No corrective action was performed. An operator with appropriate local
inspection rights should verify the PostgreSQL 17 Windows service state and
configured data directory, then confirm listener ownership and excluded-port
status. Only after that review should any separately authorized inspection be
considered. Do not delete `postmaster.pid`, change the port, alter firewall
rules or restart services based solely on this report.

## Recommendation

Another controlled R2-A2 inspection attempt is **not recommended yet**. First
resolve the unverified service/listener state without modifying database
objects. PostgreSQL and application startup remain blocked.
