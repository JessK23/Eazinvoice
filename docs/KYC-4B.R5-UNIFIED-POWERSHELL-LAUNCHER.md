# KYC-4B.R5 — Unified PowerShell Runtime Acceptance Launcher

## Result

**PARTIAL — safe plan-only launcher consolidated with R7–R10 stages; runtime execution intentionally not enabled.**

Updated `scripts/kyc-4b-runtime-acceptance.ps1` with the R11 stage manifest.

## Safety behavior

- Plan-only by default.
- Requires `-Execute` and PowerShell `ShouldProcess` confirmation for any execution path.
- Rejects protected database names.
- Requires dedicated `eazinvoice_kyc_4b_*` database naming and `eazinvoice-kyc-4b-*` cluster ownership.
- Declares restricted runtime/broker roles.
- Declares eight cases and synthetic-only provider mode.
- Does not fall back to the existing application database.
- Execution currently fails closed because the concrete Node application-runtime binding has not been supplied to the launcher.

## Offline tests

`tests/kyc-4b-launcher.test.js`: 3/3 PASS.

## Remaining blocker

The repository still lacks a concrete executable module that provisions the disposable cluster, applies migrations, starts `createServerAsync` with the isolated repository, creates authenticated synthetic sessions, maps all eight real endpoints and performs owned-resource cleanup. The launcher therefore cannot safely execute KYC-4B yet.

## Safe inspection command

From the interactive PowerShell terminal, plan only:

```powershell
& .\scripts\kyc-4b-runtime-acceptance.ps1
```

This prints the owned resource plan and performs no Docker or PostgreSQL operation.

Do not use `-Execute` until the concrete runtime binding is implemented and reviewed.
