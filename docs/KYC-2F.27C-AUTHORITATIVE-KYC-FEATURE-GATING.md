# EazInvoice — KYC-2F.27C Authoritative KYC Feature-Gating Enforcement

## Result

**KYC-2F.27C PARTIAL — legacy-status bypass closed in the reviewed gate; automated persistence-to-company gate integration remains.**

Production automated KYC remains **NO-GO**.

## Implemented

1. Added `hasAuthoritativeOnlineKycVerification()` in `apps/api/src/profile-requirements.js`.
2. KYC-dependent eligibility now requires all of:
   - current state `verified`;
   - online-provider provenance;
   - valid current evidence;
   - valid consent;
   - no manual override.
3. A legacy company record containing only `kycStatus: "verified"` or `reviewStatus: "approved"` no longer qualifies.
4. Existing manual approval API and UI protections from KYC-2F.27B remain active.

## Verification

- `node --test tests/manual-kyc-approval-policy.test.js` — **4/4 PASS**.
- `node --check apps/api/src/profile-requirements.js` — PASS.
- `node --check apps/api/src/server.js` — PASS.
- `node --check apps/web/admin.js` — PASS.
- `git diff --check` — no whitespace errors.

The focused regression explicitly proves that legacy verified/approved status is insufficient and that a complete authoritative online-verification object is accepted.

## Remaining integration requirement

The automated PostgreSQL persistence service currently stores authoritative case, evidence and decision state in its KYC persistence model. A follow-up integration must map the accepted current verification state and provenance into the company-specific gate input through a trusted server path. The client must not be able to supply this object.

That integration must be tested for pending, expired, invalidated, withdrawn-consent, contradictory, replayed, cross-company and successful-authoritative cases. No provider, migration, production database or live service was changed in this phase.

## Legacy test impact

Existing API tests that intentionally use the old admin approval route must be migrated to expect `403 ONLINE_VERIFICATION_REQUIRED`. Tests for paid-feature success must use an authoritative online-verification fixture rather than legacy company status. This work is required before claiming full repository regression success.

## Files changed

- `apps/api/src/profile-requirements.js`
- `apps/api/src/server.js`
- `apps/web/admin.js`
- `tests/manual-kyc-approval-policy.test.js`
- `docs/KYC-2F.27C-AUTHORITATIVE-KYC-FEATURE-GATING.md`
