# KYC-2F.25 — Authorization, Company Isolation and Persistence Acceptance

Status: `KYC-2F.25 BLOCKED — DISPOSABLE POSTGRESQL ENGINE UNAVAILABLE`

## Preflight

- Original database `localhost/eazinvoice`: reachable and unchanged.
- Migrations 024 and 025: present.
- Existing counts and RLS helper functions: read-only preflight passed.
- Web parity: 32/32 PASS.
- KYC-focused local regressions: 23/23 PASS.

## Required isolated acceptance

The existing disposable PostgreSQL harness could not start because Docker Desktop's Linux engine is unavailable:

`failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine`

The authorization, company-isolation and persistence scripts stopped before creating test containers or synthetic data. No original database writes occurred.

Therefore these runtime assertions remain unverified in this phase:

- authorized company persistence;
- cross-company read/write isolation;
- removed/suspended membership denial;
- client-supplied `businessId` rejection;
- persistence reload and company switching in PostgreSQL.

## Remaining action

Restore Docker Desktop's `desktop-linux` engine, then rerun the existing KYC acceptance scripts. Do not substitute the original database for disposable acceptance.

Production automated KYC remains `NO-GO`.
