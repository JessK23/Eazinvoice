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
  assert.ok(end > start, `Missing function boundary: ${endMarker}`);

  return source.slice(start, end);
}

test("accounting transactions require an authorized company data plane", () => {
  const body = extractFunction(
    "function accountingTransaction(",
    "function dateRange(",
  );

  assert.match(
    body,
    /throw\s+new\s+Error\("Authorized company data plane is required/,
    "Missing company data plane must be rejected before database access",
  );

  assert.doesNotMatch(
    body,
    /return\s+withPostgresTransaction\s*\(/,
    "Direct PostgreSQL fallback must not remain available",
  );
});

test("accounting authority migration cannot use a direct transaction fallback", () => {
  const body = extractFunction(
    "async function runAccountingAuthorityMigration(",
    "async function requireAccountingAuthority(",
  );

  assert.match(
    body,
    /throw\s+new\s+Error\("Authorized company data plane is required/,
    "Authority migration must require the authorized company data plane",
  );

  assert.doesNotMatch(
    body,
    /return\s+withPostgresTransaction\s*\(/,
    "Authority migration must not bypass company authorization",
  );
});