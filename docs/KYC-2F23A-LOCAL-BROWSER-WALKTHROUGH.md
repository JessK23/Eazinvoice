# KYC-2F.23A — Local Browser Walkthrough

Status: `KYC-2F.23A PARTIAL — CODE VALIDATED, BROWSER WALKTHROUGH BLOCKED`

## Implemented preview path

- `apps/web/dashboard.html` contains the selected-company Company KYC navigation and wizard cards.
- `apps/web/dashboard.js` exposes them only for a localhost preview with the server-supplied flag.
- `apps/web/company-kyc-wizard.js` controls current-step locking and synthetic completion.
- `apps/web/company-kyc-preview.html` and `scripts/dev-kyc-preview-server.mjs` provide an isolated local visual fixture.

The preview flag is disabled by default and is not controlled by a URL parameter or browser storage. Mock results are explicitly labeled and cannot approve production KYC.

## Validation

- Existing KYC focused tests: **17/17 PASS**.
- JavaScript syntax checks: PASS.
- `git diff --check`: PASS.
- A local preview server was started successfully on `127.0.0.1:4173` and then stopped cleanly.

The browser walkthrough could not be completed because the computer-use browser bridge could not safely determine the current Chrome URL, and the in-app browser could not reach the local loopback server. No production page was opened or modified.

## Manual walkthrough

Run:

```text
node scripts/dev-kyc-preview-server.mjs
```

Open `http://127.0.0.1:4173/company-kyc-preview.html` in a local browser. Confirm that PAN is the only actionable first step, then click the mock verification button and confirm the next step unlocks. Stop the server afterward.

## Remaining blockers

- Browser visual acceptance remains unexecuted.
- Full Dashboard runtime authentication/selected-company integration remains unverified.
- Real providers, canonical runner completion and identity-RLS acceptance remain open.

Production automated KYC remains `NO-GO`.
