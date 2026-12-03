import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../apps/api/src/postgres-accounting.js", import.meta.url),
  "utf8",
);

function extractFunction(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);

  assert.ok(start >= 0, `Missing function: ${startMarker}`);
  assert.ok(end > start, `Missing boundary: ${endMarker}`);

  return source.slice(start, end);
}

test("read-only accounting authority validator exists", () => {
  assert.match(
    source,
    /export async function requireReadOnlyAccountingAuthority\s*\(/,
  );
});

test("read-only authority validator does not acquire write locks", () => {
  const body = extractFunction(
    "export async function requireReadOnlyAccountingAuthority(",
    "export async function requireCompletedAccountingAuthority(",
  );

  assert.doesNotMatch(body, /\bfor\s+update\b/i);
  assert.doesNotMatch(body, /\bpg_advisory_xact_lock\b/i);
  assert.doesNotMatch(body, /\b(insert|update|delete)\s+(into|from|eazinvoice_)/i);
});

test("read-only authority validation checks completion and fingerprint", () => {
  const body = extractFunction(
    "export async function requireReadOnlyAccountingAuthority(",
    "export async function requireCompletedAccountingAuthority(",
  );

  assert.match(body, /ACCOUNTING_AUTHORITY_MIGRATION/);
  assert.match(body, /completed/);
  assert.match(body, /chartFingerprint\(\)/);
});

test("settlement authority validation retains its row lock", () => {
  const body = extractFunction(
    "export async function requireCompletedAccountingAuthority(",
    "export async function ",
  );

  assert.match(body, /\bfor\s+update\b/i);
});