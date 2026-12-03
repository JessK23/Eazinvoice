# Google Play Closed Testing Upload Prompt

Use this prompt when handing off the current EazInvoice Android closed-testing upload:

```text
Prepare and upload the current EazInvoice Android release AAB to Google Play Console Closed Testing.

Use the repository state as the source of truth. Do not rely on prior chat memory.

Current release candidate:
- Package/application ID: com.eazinvoice.app
- versionName: 1.2.0
- versionCode: 5
- Target track: Google Play Closed Testing
- Artifact to upload: android/app/build/outputs/bundle/release/app-release.aab

Included Android updates:
- Production API config UI remains hidden from the mobile app.
- Login, signup OTP, wrong password/OTP, and forgot/reset password flows use visible status/error handling.
- Session persistence remains backed by Capacitor Preferences/localStorage fallback.
- Dashboard uses compact financial cards, secondary metrics, needs-attention rows, and an eight-tile quick-action grid.
- Bottom navigation remains exactly five items: Home, Sales, Purchases, Accounting, More.
- Reports, Compliance, More, document actions, and AI Agent remain reachable without backend/accounting/security regressions.
- AI Agent uses only the locally supplied PNG bot asset at apps/mobile/assets/eazy.png.
- The old inline/SVG bot must not be reintroduced.

Before upload, verify:
- git status and diff are understood.
- npm run build passes.
- npm test passes.
- npm run web:p22-check passes.
- npm run mobile:check passes.
- node tests/mobile-document-actions.test.js passes.
- npm run mobile:sync has been run.
- npm audit reports 0 vulnerabilities or any findings are explicitly triaged.
- git diff --check passes.
- The release AAB exists and is newer than the latest mobile changes.
- The AAB uses versionCode 5.

Do not:
- Change signing keys.
- Change backend/accounting/security behavior.
- Commit or push unless explicitly approved.
- Upload to production.
```
