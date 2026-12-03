# Phase 3D — Windows Localhost EACCES Test Resolution

## Final verdict

**ALL FIVE TESTS PASSED**

The five tests previously blocked by restricted Codex localhost networking executed successfully through the existing approved elevated execution mechanism. No application code, tests, Windows security settings, PostgreSQL configuration, Codex configuration, staging, commit, push, or deployment was changed by this verification phase.

## Baseline and preservation

- Repository: `C:\Users\Jess\Documents\eazinvoice`
- Branch: `main`
- `HEAD`: `134ac8c57149b450e1602d3aacec9d0e655b02a1`
- `origin/main`: `134ac8c57149b450e1602d3aacec9d0e655b02a1`
- Existing working-tree changes preserved

## Previously blocked tests

The five blocked tests were:

- `production OTP response never exposes the generated code`
- `signup OTP is not application-autofilled and resend invalidates the previous code`
- `OTP is one-time and invalid attempts are bounded`
- `company signup preserves registrant mapping and does not create a partial account on invalid registrant data`
- `PaymentRequest HTTP API exposes list, get, create, and cancel only`

They are located in:

- `tests/auth-signup-security.test.js` — four tests;
- `tests/payment-request.test.js` — one test.

## Original failure

Original command:

```text
node --test tests/invoice-detail-web.test.js tests/web-navigation-ownership.test.js tests/vendor-bill-web-exposure.test.js tests/action-contract.test.js tests/payment-allocation.test.js tests/payment-atomic.test.js tests/payment-request.test.js tests/auth-signup-security.test.js
```

The restricted Codex session reported errors of the form:

```text
TypeError: fetch failed
cause: Error: connect EACCES 127.0.0.1:<ephemeral-port>
errno: -4092
syscall: connect
address: 127.0.0.1
```

Source inspection confirms the tests call `server.listen(0)` and then construct HTTP URLs using `http://127.0.0.1:<server.address().port>`. The failure occurred during the HTTP client connection, after the test server had started; it was not a test-runner assertion failure or application exception.

## Environment diagnosis

The effective Codex Desktop session exposed:

- Codex Desktop on Windows;
- Codex version `0.162.0-alpha.2`;
- Windows sandbox mode `unelevated`;
- `CODEX_SANDBOX_NETWORK_DISABLED=1`.

The non-secret Codex configuration is at:

`C:\Users\Jess\.codex\config.toml`

It contains `[windows] sandbox = "unelevated"` and a project `network_access = true` setting. The effective session restriction still disabled localhost network access for the normal sandboxed command. No configuration was changed.

A harmless restricted PowerShell probe to `127.0.0.1:5432` also failed, consistent with the session-level restriction. User-side PowerShell and Node listener checks independently confirmed that Windows itself can bind localhost ports, so the evidence points to the Codex restricted execution environment rather than the application test code or Windows listener capability.

## Approved rerun

The exact blocked-test command was rerun through the approved elevated execution mechanism:

```text
node --test tests/auth-signup-security.test.js tests/payment-request.test.js
```

Result:

- **23 passed**
- **0 failed**
- **0 blocked**
- **0 skipped**

This includes all five formerly blocked tests.

## Combined regression

The relevant combined suite was then rerun through the same approved execution mechanism:

```text
node --test tests/invoice-detail-web.test.js tests/web-navigation-ownership.test.js tests/vendor-bill-web-exposure.test.js tests/action-contract.test.js tests/payment-allocation.test.js tests/payment-atomic.test.js tests/payment-request.test.js tests/auth-signup-security.test.js
```

Result:

- **83 passed**
- **0 failed**
- **0 blocked**
- **0 skipped**

## Safety result

- No sandbox setting changed.
- No permanent network permission was granted.
- No `danger-full-access` mode was used.
- No application or test file was modified for the rerun.
- No database, firewall, PostgreSQL, Render, staging, commit, push, or deployment action was performed.

## Recommendation

The localhost execution blocker is resolved for this verification path. Phase 3D.7 may proceed with its exact seven-file commit boundary, subject to the pre-commit baseline and staged-diff checks.
