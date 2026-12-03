# EazInvoice Stage 1E Gate B-P4 — Canonical Target Contract Repair

## Result

P4 is complete offline. The runtime remains unexecuted and Gate B remains subject to a repeated read-only preflight.

## Root cause

Stage 1E approved `eazinvoice-stage1e-*` and `eazinvoice_stage1e_*` identities, while the reused KYC provisioner independently derived `eazinvoice-kyc-4b-*` and `eazinvoice_kyc_4b_*` identities and KYC ownership labels. The launcher exported a Stage 1 target, but the provisioner did not consume it. This allowed component-level tests to pass while the composed runtime had no single authoritative target.

## Corrections

- Stage 1E now includes the canonical ownership label in its validated plan identity.
- The Stage 1E provision handler passes run ID, database, container and ownership label explicitly to the provisioner.
- The provisioner consumes explicit Stage 1E names and never regenerates them.
- Returned target metadata includes the actual port, credentials and ownership label.
- The runner rejects any provisioned target whose names, ownership label, credentials, port or disposable flags do not match the approved plan.
- Cleanup accepts the returned ownership label and verifies that label before removal.
- Stage 1E accounting HTTP execution receives the canonical accounting case matrix and rejects an incomplete or duplicate matrix.
- KYC-4B defaults remain unchanged when no Stage 1E target is supplied.

## Offline verification

Node syntax checks passed for the modified runtime modules. The focused Stage 1E/KYC provisioner and identity suites passed **24/24**. `git diff --check` passed; existing line-ending warnings are non-fatal.

No Docker, PostgreSQL, migrations, Render resources, HTTP acceptance or production resources were accessed.

## Remaining gate

Repeat the P3 read-only preflight against the composed launcher. Only after that review passes may a separately authorized disposable PostgreSQL acceptance run be considered. This work does not prove shared-PostgreSQL RLS behavior or physical database-per-company isolation.
