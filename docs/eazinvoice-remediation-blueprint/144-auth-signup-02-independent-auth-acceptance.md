# PHASE

AUTH-SIGNUP-02 — Independent Authentication Acceptance and Production Readiness Gate

# MODE

Read-only adversarial acceptance. No production code, tests, migrations, configuration, staging, commit, push, deployment, reset, clean, stash, restore, or deletion was performed during this gate. Only this acceptance report was created.

# WORKTREE SAFETY

The authentication candidate consists of:

- `apps/api/src/server.js`
- `apps/web/auth.js`
- `tests/auth-signup-security.test.js`
- Report 143

The index is empty. Pre-existing accounting modifications remain present and untouched:

- `apps/api/src/store.js`
- `apps/api/src/accounting-service.js`
- `tests/provider-settlement-accounting.test.js`
- `tests/provider-tax-document.test.js`

The pre-existing `android/app/build.gradle` modification and unrelated untracked artifacts remain untouched.

# OTP EXPOSURE VERDICT

**PASS, subject to production environment configuration.**

The local OTP store now uses `crypto.randomInt`. The normal production response contains only email/provider/expiry metadata; raw `devOtp` is omitted unless the server is explicitly running in a non-production environment or an explicit test option enables it. The browser no longer reads or injects `response.devOtp`.

The OTP does not appear in URLs, application logs, analytics, or the new report. The server's SMTP message still receives the code privately for delivery. Error responses do not return the code.

Production must set `EAZINVOICE_ENV=production` or `NODE_ENV=production`. If both are absent or incorrectly configured, the development compatibility response can be enabled; that is a deployment configuration requirement, not evidence that production is safe without the correct environment.

# OTP LIFECYCLE VERDICT

**PASS for the implemented in-process authority.**

Verified behavior:

- server-side expiry;
- expired-entry deletion;
- resend replacement/invalidation;
- one-time consumption;
- five invalid-attempt limit;
- route-level request rate limiting;
- email/mode scoping;
- no application-side OTP injection.

Restart behavior is intentionally non-durable: an in-memory OTP is invalid after process restart. That fails closed but may require the user to request a new code. Multi-process OTP sharing is not implemented and remains an operational scaling consideration if the deployment runs more than one API process.

# COMPANY SIGNUP VERDICT

**PASS structurally.** Company registrant name, designation, email, and normalized mobile are validated server-side. Invalid registrant data is rejected before user mutation. Successful signup preserves the existing Account → Business → Work authority model and does not impose paid KYC on free registration.

Existing individual, group, login, password-reset, duplicate-email, and company signup regressions pass.

# TRANSACTION SAFETY

**PASS for the covered mutation.** Password and registrant validation occur before the user mutation. The user mutation is awaited. A persistence failure returns `503 REGISTRATION_UNAVAILABLE` and does not create a session. The existing store/persistence transaction remains the authority for account state.

The acceptance did not identify a second company-creation authority in the signup route. Business-profile creation remains a later authenticated workflow rather than an implicit browser-side mutation.

# FETCH FAILED INVESTIGATION

The frontend uses same-origin `window.location.origin` and calls:

- `POST /auth/email-otp/request`
- `POST /auth/signup`

The API routes exist and the local HTTP tests exercised them successfully. Network exceptions are now mapped to a safe connection message. Backend registration persistence errors are mapped to a safe temporary-unavailable message.

The original production failure cannot be reproduced from repository evidence alone. The exact failing request, response status, proxy/CORS state, and deployed backend log entry remain unknown.

**PRODUCTION ROOT CAUSE: UNVERIFIED.**

Required evidence is a browser Network trace showing request URL, method, status, and sanitized response metadata, plus secured server logs correlated by request time. Do not capture or share passwords, OTP values, session tokens, or authorization headers.

# TEST QUALITY

The focused tests assert OTP redaction, absence of application autofill, resend invalidation, bounded attempts, one-time use, company registrant mapping, and no user creation on invalid registrant data. Existing API tests cover expiry/error/login/reset/duplicate-email/company behavior.

The remaining coverage limitations are live browser autofill-provider behavior, multi-process OTP sharing, restart recovery/liveness, and the actual deployed network failure. These are explicitly not treated as proven by local unit/integration tests.

# FOCUSED TESTS

`tests/auth-signup-security.test.js`: **4 passed, 0 failed**.

# AUTH/API REGRESSIONS

Combined authentication/API command:

```text
node --test --test-isolation=none --test-concurrency=1 \
  tests/auth-signup-security.test.js tests/api.test.js
```

Result: **174 passed, 0 failed**.

# LINT

`npm run lint` — **PASS**.

# BUILD

`npm run build` — **PASS**.

# POSTGRESQL STATE

`npm run db:verify-state` — **PASS**. PostgreSQL state round-trip verified.

No signup schema or migration change was introduced. PostgreSQL report verification was not rerun because this gate changed no accounting/reporting authority.

# DIFF CHECK

Targeted `git diff --check` completed without content errors. Only expected Windows LF→CRLF warnings were emitted.

# DEPLOYMENT READINESS

The correction requires deployment of:

- `apps/api/src/server.js` to the API service;
- `apps/web/auth.js` to the web service/static bundle;
- `tests/auth-signup-security.test.js` and Report 143 as repository artifacts if the approved commit includes them.

No migration is required. Verify Supabase or app-SMTP configuration and explicitly set the production environment marker before deployment. Do not deploy automatically.

# OUTSTANDING RISKS

- The original production registration failure is not yet identified.
- A real deployed signup has not been completed after the correction.
- Multi-process OTP persistence is not available if the API is horizontally scaled.
- Browser/password-manager autofill must still be observed on the deployed page to distinguish external autofill from application injection.

# APPROVED COMMIT BOUNDARY

If the user elects to commit after this gate, the narrowly approved AUTH-SIGNUP implementation boundary is:

- `apps/api/src/server.js`
- `apps/web/auth.js`
- `tests/auth-signup-security.test.js`
- Report 143

Report 144 is acceptance evidence and is not automatically included. No accounting file is approved.

# REPORT

Report 144 — AUTH-SIGNUP-02 Independent Authentication Acceptance.

# FINAL VERDICT

**A — READY TO COMMIT — PRODUCTION VERIFICATION PENDING**

The code-level authentication correction passes independent acceptance. This verdict does not claim that the live production registration failure is resolved. After any commit/deployment, perform a fresh OTP request, manually enter the emailed code, complete a Company signup, and capture sanitized Network/log evidence if the request still fails.
