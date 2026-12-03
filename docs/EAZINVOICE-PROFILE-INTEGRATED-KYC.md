# Profile-integrated KYC implementation

## Status

Implemented offline; production activation remains disabled and NO-GO pending KYC-4B runtime acceptance and authorized provider onboarding.

## Changes

- Personal and business verification status surfaces now live in My Account profile sections.
- Workspace no longer exposes the standalone Company KYC preview or navigation entry.
- Account Activation continues to use `/account/activation` and the universal enforcement flag `EAZINVOICE_MANDATORY_KYC_ENFORCEMENT`.
- Green `Verified` is rendered only from authoritative backend evidence. Identifier formatting, pending states, provider unavailability and legacy status flags do not qualify.
- Business registration rows are derived from entity type and GST registration; GSTIN, MCA and Udyam are not universally mandatory.
- Existing company-scoped activation evaluation and RLS boundaries are preserved.

## Provider and synchronization boundaries

The profile surfaces do not fabricate provider results or documents. Live validation remains disabled until provider authorization and runtime acceptance are complete. Existing backend verification/evidence services remain the source of truth; profile synchronization must remain an explicit, user-confirmed action.

## Verification

- Focused activation and profile UI tests: 11/11 PASS.
- JavaScript syntax checks: PASS.
- `git diff --check`: PASS.
- No production resources, migrations, providers, commits or deployments were used.

## Remaining work

Provider-backed inline validation and confirmed-data synchronization require authorized provider sandbox access. KYC-4B runtime acceptance remains outstanding.
