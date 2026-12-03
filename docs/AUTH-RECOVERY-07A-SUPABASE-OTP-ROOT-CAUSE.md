# AUTH-RECOVERY-07A — Supabase OTP Root-Cause Diagnosis

Status: `AUTH-RECOVERY-07A PARTIAL — ADDITIONAL PROVIDER EVIDENCE REQUIRED`

## Authentication flow

The local flow is:

`apps/web/auth.js` → `POST /auth/email-otp/request` → Supabase Auth `/auth/v1/otp` → Supabase email delivery.

If Supabase fails, the API attempts an application SMTP fallback only when all `EMAIL_SMTP_*` settings are present. The fallback is currently unavailable.

## Configuration and endpoint evidence

- Supabase URL: configured; project host `cbofukvutehueqcxmwwc.supabase.co`
- Supabase anonymous/publishable key: present; value withheld
- Non-mutating `GET /auth/v1/settings`: HTTP 200
- Supabase Auth email provider: enabled
- Local application SMTP fallback: not configured
- No provider settings, credentials or secrets were printed

## Exact failure evidence

The interactive local request reported: `Supabase: failed. EazInvoice SMTP: not_configured.` The application did not expose the underlying sanitized Supabase error code/message, so the exact provider-side cause cannot be proven from the current local evidence.

The failure is therefore classified as `provider-side email delivery/configuration or request-level failure — exact category unresolved`, not as a confirmed invalid-key, network, TLS or application identity defect. The Supabase settings endpoint being reachable proves connectivity and endpoint access, but not successful OTP delivery.

## Rate limiting

The application limits `/auth/email-otp/request` to 20 requests per client IP per 60 seconds. The observed retry restriction was respected; no reset or bypass was performed. Supabase/provider limits may also apply.

## Recommended correction

The smallest correction is to inspect the Supabase project's approved Auth email provider, sender/domain configuration, delivery logs and project-level rate-limit events in the Supabase dashboard. This requires authorized dashboard access and must be performed there; no hosted settings were changed in this phase.

Do not add SMTP credentials, rotate keys, modify redirect settings or change provider configuration without explicit approval.

## Tests

- Supabase configuration presence audit: PASS.
- Supabase Auth settings reachability: PASS, HTTP 200.
- Email provider enabled: PASS.
- OTP request: not repeated during diagnosis.
- OTP delivery: NOT VERIFIED.
- Administrator login: NOT VERIFIED.
- Dashboard access: NOT VERIFIED.
- `server.js` and `auth.js` syntax checks: PASS.
- `git diff --check`: PASS apart from existing line-ending warnings.

Database, accounts, permissions, company memberships, accounting records and KYC records were unchanged. Production automated KYC remains `NO-GO`.
