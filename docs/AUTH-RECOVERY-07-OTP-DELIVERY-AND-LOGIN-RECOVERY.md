# AUTH-RECOVERY-07 — OTP Delivery and Administrator Login Recovery

Status: `AUTH-RECOVERY-07 BLOCKED — AUTHENTICATION PROVIDER OR CONFIGURATION UNAVAILABLE`

## Findings

- PostgreSQL identity, migration 025 and company ownership remain healthy.
- Supabase is selected as the primary OTP provider because `SUPABASE_URL` and an anonymous/publishable key are configured locally.
- The configured Supabase project host is present, but the OTP request failed during the interactive check. The exact provider-side cause was not exposed by the application response.
- Local application SMTP fallback is not configured: `EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`, `EMAIL_SMTP_USER`, `EMAIL_SMTP_PASS`, `EMAIL_SMTP_FROM` and `EMAIL_SMTP_SECURE` are absent.
- The application correctly reported the fallback as unavailable rather than bypassing authentication.
- Local OTP requests use an in-memory store and a 60-second request window; OTP requests are limited to 20 per client IP per minute. No rate limit was bypassed or reset.

## Interactive result

The account `info@eazinvoice.com` was resolved by the PostgreSQL-backed login flow. OTP delivery did not complete reliably, and the attempted password/OTP login returned the generic `Invalid email, password, or OTP` response. No authenticated session or Dashboard access was established.

No password or OTP is recorded here. Because a password was previously exposed during recovery, it should be changed through the normal password-reset flow after access is restored.

## Tests and checks

- Configuration presence audit: PASS; no secret values printed.
- OTP provider/error-path inspection: PASS; failure is surfaced without bypass.
- Rate-limit implementation inspection: PASS; limits remain enabled.
- PostgreSQL identity and migration state: PASS.
- API startup on port 3011: PASS.
- Actual administrator login: NOT VERIFIED.
- Dashboard/company access: NOT VERIFIED.
- Syntax and `git diff --check`: PASS, with existing line-ending warnings only.

## Required correction

Restore the approved Supabase OTP delivery configuration or obtain explicit approval for a supported local SMTP fallback. Do not add credentials to the repository, disable rate limiting, create an account, reset the password automatically, or modify Supabase settings from this run.

After the provider is corrected and the rate limit has naturally cleared, the user should request one OTP, retrieve it from email, and enter it directly into the local application. Then verify the authenticated company Dashboard and Company KYC preview.

Database and accounting records were preserved. Production automated KYC remains `NO-GO`.
