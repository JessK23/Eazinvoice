# Android End-to-End Auth and Build Audit

Audit baseline: `f02f4a8e08f75d1181040c7b94358a0dbe20aaf4` on `main`.

## Executive summary

The Android pipeline is current and reproducible: `apps/mobile` is the Capacitor `webDir`, `npm run mobile:sync` copies it into `android/app/src/main/assets/public`, and Gradle packages those synchronized assets. Hashes of `apps/mobile/app.js` and `index.html` match the Android assets after sync. The reported API panel was present in current source `renderMore()` and was removed surgically. Login and reset handlers already surface API failures through the visible status line; automated auth and reset coverage passes 164/164 overall. Physical authentication, persistence, and UI retesting remain required.

## Physical defects and diagnosis

The screenshot’s API endpoint/Save panel was a real current-source regression, not stale code: it existed in `renderMore()` and the endpoint form’s CSS overrode its `hidden` attribute. The installed app had package `com.eazinvoice.app`, versionName `1.2.0`, versionCode `4`; no evidence indicates a stale Capacitor copy or Gradle packaging defect. The lower auth submit controls also had duplicate click interception and native validation could block the custom handler; the repair now uses a direct form listener with `novalidate` so Sign in, Create account, and Reset password always reach explicit validation and error handling.

Root-cause classification:

- API configuration UI: **I — UI exposure defect**, repaired.
- Login/reset silent behavior: **surgical event-handler and validation repair applied**; the direct form submit path now owns all three auth actions and handlers map HTTP/network failures to visible status text. Physical controlled-account verification remains required.
- Stale code 4 / Capacitor sync / Gradle packaging: **not supported by evidence**; synchronized hashes match source and debug Gradle build succeeds.

## Auth flow trace

Mobile requests use the production native default `https://www.eazinvoice.com`.

- OTP: `POST /auth/email-otp/request` with email, mode, and `client: mobile`.
- Login: `POST /auth/login` with email, password, OTP; token is persisted under `eazinvoice_mobile_session_v3`, workspace data is hydrated, and the app renders the authenticated shell.
- Reset: `POST /auth/password-reset` with email, OTP, and new password; success returns to login mode with a clear success message.
- Errors: `withBusy()` catches `MobileApiError` and writes a user-safe message to the `role=status` line, including 401/403/429/503/network/timeout cases.

## API configuration resolution

The visible More → API Endpoint panel and Save endpoint control were removed. The endpoint form is additionally forced hidden by CSS. The production endpoint remains build-defined for native runtime, and the original DOM API form remains hidden for development compatibility. No localhost endpoint or secret is exposed in the production native default.

## Session, navigation, and screens

Session restore/save/logout behavior is token-based and does not persist plaintext passwords. Five-item navigation remains Home, Sales, Purchases, Accounting, More. Dashboard, Invoice/PO/WO, Reports/Compliance, AI Agent, account deletion, and logout paths remain in source and tests. AI Agent remains read-only/draft-safe with inline SVG robot states and reduced-motion CSS.

## Build and validation

- `npm run build`: PASS
- `npm test`: PASS, 164/164
- `npm run web:p22-check`: PASS, 32/32
- `npm run mobile:check`: PASS, 8/8
- `node tests\\mobile-document-actions.test.js`: PASS, 9/9
- `npm run mobile:sync`: PASS
- Java 17 `android\\gradlew.bat -p android assembleDebug`: PASS
- `npm audit`: PASS, 0 vulnerabilities
- `git diff --check`: PASS
- `npm run release:check`: reports only the intentional generated debug APK as present; this is an artifact-policy warning after building the physical test APK, not a source/build failure.

Test APK: `android/app/build/outputs/apk/debug/app-debug.apk` (test build only). It was freshly synchronized, rebuilt, installed, and launched on the paired V2037 phone. No versionCode change, signing change, Play upload, commit, or push was made.

## Physical retest checklist

Reconnect Wireless debugging, install the APK, and verify: API panel absent; wrong password and wrong/expired OTP show clear errors; fresh OTP plus correct credentials opens Dashboard; close/reopen and force-stop/reopen restore a valid session; Forgot Password reset returns to login and accepts the new password; all five nav areas, AI Agent, Back navigation, reduced motion, offline retry, and explicit logout behave as expected.

## Remaining gates

Controlled live OTP/password-reset mailbox testing, physical session/UI/network/performance validation, Render revision confirmation, Razorpay live proof, Play Data Safety/listing, and WordPress validation remain external. VersionCode 5 must not be built until this physical retest passes.

## Git status

This audit and the surgical UI/test changes are uncommitted and unpushed by design. Existing untracked plugin ZIPs and `tools/` remain untouched.
