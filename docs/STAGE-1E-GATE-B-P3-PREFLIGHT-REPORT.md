# EazInvoice — Stage 1E Gate B-P3 Integrated Preflight

## Classification

**PREFLIGHT BLOCKED — Gate B execution must not be authorized.**

## Confirmed coding-level blockers

1. **Stage 1E and KYC provisioners use different target contracts.**

   `stage-1e-accounting-acceptance.mjs` validates `eazinvoice-stage1e-*` names and `eazinvoice_stage1e_*` databases. The actual `kyc-4b-postgres-provisioner.mjs` creates `eazinvoice-kyc-4b-*` containers and validates `eazinvoice_kyc_4b_*` databases. The Stage 1E composition delegates provisioning to the KYC entrypoint, so the planned identity is not the identity that would be provisioned.

2. **Run identity/database variables are not aligned.**

   The Stage 1E PowerShell launcher exports `STAGE_1E_TARGET_JSON`, but the KYC entrypoint's provision closure reads `KYC_4B_RUN_ID` and `KYC_4B_DATABASE_NAME`. The actual run therefore does not consume the launcher-approved identity/database contract.

3. **Provisioned target is not checked against the approved plan.**

   The Stage 1E runner updates `state.target` from provision output, but does not require exact equality with the launcher plan before roles, migrations or fixtures. This defeats the P2 plan-to-runtime identity guarantee.

4. **Port and ownership checks occur only inside the delegated provisioner.**

   The Stage 1E preflight does not independently verify that the returned target has a valid port, matching ownership label, expected container/database names and complete credentials before dependent pools are constructed.

5. **The requested Stage 1E acceptance matrix is not the same as the KYC matrix.**

   Stage 1E declares ten accounting cases, while the delegated KYC runtime has its own canonical HTTP case list and lifecycle. The composition must prove that the accounting runner's exact route/case contract is what the real server executes.

## Evidence

- Repository: `C:/Users/Jess/Documents/eazinvoice`
- Branch: `eazinvoice/database-integration`
- HEAD: `276183ef1335572d0b1ed87157dbbf3b1e69509f`
- Offline regression: **24/24 PASS**
- Docker/PostgreSQL/migrations/HTTP/Render: **not executed**

## Required repair

Choose one canonical target contract and use it end to end. Pass the approved run ID/database explicitly into the provisioner; require the provisioner to return the same identity plus port, roles, credentials and ownership metadata; compare the returned target with the approved plan before any dependent stage; and validate the exact accounting route/case matrix against the real application binding. Then rerun the offline suite and this preflight.

## Proposed resources if later authorized

Only one newly created, uniquely labelled PostgreSQL 17 container, its disposable database and run-owned roles/pools should be created, followed by a loopback application listener and synthetic records. Cleanup must remove only that exact owned container and verify absence.
