# KYC-2F.25A — Disposable PostgreSQL Recovery

Status: `KYC-2F.25A PARTIAL — SAFE STRATEGY IDENTIFIED; CREATION AUTHORIZATION REQUIRED`

## Infrastructure diagnosis

- Docker context: `desktop-linux`.
- Docker engine: unavailable; `dockerDesktopLinuxEngine` pipe is missing.
- Local PostgreSQL: reachable on the existing local installation.
- Current original target: database `eazinvoice`, role `postgres`.
- Current role is superuser and has database-creation privilege.
- Original database connectivity and migration state were not changed.

## Safe alternative

An isolated local PostgreSQL database is viable, provided it is uniquely named, uses synthetic data only, has a dedicated restricted runtime role, and is explicitly passed to the KYC harness. The original `eazinvoice` database and production databases must not be used for write testing.

## Stop condition

The recovery instructions require stopping when isolated database creation needs administrative privileges. The available role is `postgres` with `rolsuper=true` and `rolcreatedb=true`, so no database or role was created in this phase.

## Next approval required

Explicitly authorize creation of one uniquely named local disposable KYC database and its dedicated restricted test role. After that approval, the harness can apply only the required synthetic KYC/identity fixtures, run KYC-2F.25, and remove only those positively identified disposable resources.

Docker was not modified, the original database was not written, and production was not accessed. Production automated KYC remains `NO-GO`.
