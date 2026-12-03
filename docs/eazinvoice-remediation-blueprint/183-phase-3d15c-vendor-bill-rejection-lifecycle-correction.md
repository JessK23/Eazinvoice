# Phase 3D.15C — Vendor Bill Payment Attempt Rejection Lifecycle Correction

## Baseline

- Branch: `main`
- `HEAD == origin/main == 13acdbb3a418f76fb79c6a5ef1bf5b6d06dcb514`
- No implementation files were changed, staged, committed, pushed, or deployed.

## Report 182 finding

Report 182 correctly identified that a definitive rejection must release the active payment attempt while an ambiguous outcome must retain its idempotency key.

## Contract dependency

The existing browser client in `apps/api/src/client.js` throws a plain `Error` for every non-2xx response and does not preserve HTTP status, error code, or persistence-outcome metadata. The Vendor Bill Web page therefore cannot safely distinguish:

- a conclusive validation/business rejection that proves no payment was recorded; from
- a 5xx or persistence failure where the payment outcome may be unknown.

Treating every non-`TypeError` as a definitive rejection would violate the required safety rule and could generate a second payment after an uncertain server-side result. Changing the shared client or backend error contract would exceed this surgical Web-only correction boundary.

## Findings

- Definitive rejection handling: **blocked by missing response classification**.
- Ambiguous/network handling: existing UUID retention is safe.
- Confirmed success handling: existing authoritative refresh is preserved.
- Backend payment and accounting authority: unchanged and not reopened.

## Required prerequisite

Provide an existing or separately approved response contract that preserves safe rejection classification for the Vendor Bill payment endpoint—at minimum a status/error classification that distinguishes confirmed non-recording rejection from ambiguous persistence/server failure. Then implement the Web state transition within the approved boundary.

## Existing evidence

- Focused Vendor Bill/Web regressions: **47 passed, 0 failed**.
- Previously completed full elevated suite: **543 total, 541 passed, 0 failed, 2 skipped**; the two skips are live PostgreSQL concurrency checks.
- Lint, build, syntax, and diff checks previously passed.

## Verdict

**BLOCKED — BACKEND CONTRACT DEPENDENCY**
