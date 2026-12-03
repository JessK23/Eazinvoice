# KYC-4B Final Runtime Acceptance

Status: FAIL — first authorized runtime attempt stopped at fixture persistence.

The PowerShell launcher now invokes `scripts/kyc-4b-runtime-entrypoint.mjs` only with explicit `-Execute`, `ShouldProcess` approval, and an explicit `KYC_4B_RUNTIME_BOOTSTRAP` module. Node failures propagate to PowerShell. Plan-only mode remains the default. Cleanup now preserves registered ownership metadata and can clean a partially provisioned container even when provisioning throws before returning a target.

## Authorized attempt

- Command: `$env:KYC_4B_RUNTIME_BOOTSTRAP = ".\\scripts\\kyc-4b-runtime-bootstrap.mjs"; .\\scripts\\kyc-4b-runtime-acceptance.ps1 -Execute`
- Run: `eazinvoice-kyc-4b-d311b5e7db91`
- Database: `eazinvoice_kyc_4b_2fe475347aef`
- First failure: fixture persistence — `relation "kyc_verification_cases" does not exist`
- HTTP cases: not executed
- PostgreSQL outcome assertions: not executed
- Cleanup: verified; read-only Docker inspection found no matching container
- Retry: not performed

The remaining blocker is migration/schema readiness: the disposable target did not contain `kyc_verification_cases` when R21 fixture persistence began. This must be diagnosed before another authorization request.

The fourth-attempt infrastructure defects were subsequently isolated: readiness used a probe that was not identical to the role-setup SQL path, and the PowerShell plan identity was not passed into the Node provisioner. The repair requires an explicit run identity and validates container running state, TCP readiness, PostgreSQL 17 version and `current_database()` before role setup.

The fifth attempt failed before resource registration; cleanup then incorrectly required a target and masked the primary provisioning error. Cleanup now succeeds with an empty owned-resource set and the coordinator preserves the original stage error while reporting any cleanup error separately.

The Node CLI rejects implicit bootstrap or ambient runtime composition. A reviewed bootstrap module is still required before any disposable resources can be created. No Docker, PostgreSQL, migrations, application server, HTTP acceptance, providers or protected resources were accessed.
