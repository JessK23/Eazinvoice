# Production Smoke and Physical Android Validation

Validation date: 12 September 2026  
Commit under test: `f02f4a8e08f75d1181040c7b94358a0dbe20aaf4` (`main`, matching `origin/main`)

## Production deployment and URLs

The public service is reachable and appears Render-hosted (`x-render-origin-server: Render`). Repository configuration does not expose the Render deployment revision or timestamp, so the Render dashboard must confirm that commit `f02f4a8` is the live deployment.

| Check | Result |
|---|---|
| `https://www.eazinvoice.com/readyz` | HTTP 200; production, PostgreSQL, database reachable, schema compatible, no issues |
| `https://www.eazinvoice.com/apps/web/delete-account.html` | HTTP 200; public EazInvoice deletion request page |
| `https://www.eazinvoice.com/apps/web/auth.html?tab=login` | HTTP 200 |
| `https://www.eazinvoice.com/apps/web/privacy.html` | HTTP 200 |

Account deletion is discoverable in the app at More → Account → Review deletion options. The page uses verified email support requests, includes retention wording, and does not hard-delete required financial history. It is ready for Play Console only because the public URL now returns HTTP 200; still confirm the page visually in the Play-facing browser.

## Safe production smoke

Automated local coverage remains green: build PASS, full tests 164/164, web parity 32/32, mobile parity 8/8, mobile workflow tests 9/9, Capacitor sync PASS, release check PASS, and npm audit 0 vulnerabilities. No production write, payment, journal, filing, finalization, refund, or deletion was executed from this validation.

The following authenticated checks require a controlled test account and were not executed without credentials: login/workspace, business switching, dashboard data, sales/purchases/accounting/report read-only screens, compliance summaries, and AI Agent read-only prompts.

## OTP and password reset

Live signup OTP, login OTP, SMTP fallback, forgot-password OTP, password reset, and old-password rejection require access to a controlled mailbox. They remain `EXTERNAL CONTROLLED TEST REQUIRED`; do not treat local automated tests as live delivery proof.

## Physical Android validation

Required on the versionCode 4 internal/closed-test build before creating versionCode 5:

1. Install/open, log in, verify business context and dashboard.
2. Close/reopen, force-stop/reopen, and restart-device/reopen; confirm valid session restoration.
3. Explicit logout; confirm login is required after reopening.
4. Safely exercise expired-session handling, offline navigation/retry, and recovery after reconnect.
5. Check five-item navigation, dashboard cards, Invoice/PO/WO forms, Reports/Compliance, More, account-deletion link, Android Back behavior, keyboard layout, portrait/landscape, TalkBack, text scaling, contrast, and touch targets.
6. Open AI Agent; verify robot idle/thinking/success/error states, structured read-only response, no autonomous finalization/payment/journal/filing/deletion controls, and reduced-motion behavior.
7. Observe qualitative startup/navigation/keyboard performance as GOOD, ACCEPTABLE, or POOR without inventing timing metrics.

Status: `ANDROID SESSION PERSISTENCE — EXTERNAL DEVICE REQUIRED`; `PHYSICAL UI — EXTERNAL DEVICE REQUIRED`; `NETWORK RECOVERY — EXTERNAL DEVICE REQUIRED`.

## Razorpay, Play, and WordPress gates

No live Razorpay payment was performed. Real checkout, webhook 2xx, signature verification, entitlement activation, and duplicate-webhook idempotency remain external gates. Play Data Safety/store listing and official WordPress validation also remain external.

The next Play upload must use versionCode `>= 5`; versionCode 4 must not be reused. No new AAB or Android version change was made in this validation.

## Blockers and recommendation

No application-code blocker was found. External gates are Render revision confirmation, controlled live auth testing, physical-device validation, and Razorpay/Play/WordPress verification. Proceed to the versionCode 5 release build only after the Render revision is confirmed and the physical-device smoke checklist is complete.
