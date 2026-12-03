# KYC-2F.24A — Authenticated Dashboard Runtime Acceptance

Status: `KYC-2F.24A PARTIAL`

## Independently verified

- Local PostgreSQL target: `localhost/eazinvoice`.
- Migrations 024 and 025 present; migration 025 marker confirmed.
- API previously started successfully on port 3011.
- Web parity: 32/32 PASS.
- KYC-focused regression suite: 24/24 PASS.
- Dashboard code passes the selected workspace `businessId` into the Company KYC wizard.
- Localhost-only feature gating and company-specific applicability are present.

## Automated test result

The focused tests covered KYC schema/RLS contracts, document authority, company orchestration, persistence-service authorization/rollback/idempotency and admin review UI. They were not authenticated requests against the live Dashboard session.

## User-observed / unavailable

- The user's authenticated Chrome session was not accessible to the automation context.
- Opening the Dashboard in the available clean browser redirected to login.
- No additional OTP was requested.
- Authenticated Dashboard navigation, real company authorization, company switching and authenticated persistence remain unverified.

## Safety

No migrations, OTPs, provider calls, permissions, memberships, KYC records, financial records or subscriptions were changed.

## Remaining action

The user must open the already authenticated local Dashboard manually, select the existing company, open Company KYC, refresh/reopen it, and confirm the displayed company context and PAN-first wizard. Production automated KYC remains `NO-GO`.
