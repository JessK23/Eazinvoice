import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const source = fs.readFileSync(new URL("../scripts/postgres-readonly-baseline-inspector.mjs", import.meta.url), "utf8");

test("baseline inspector is SELECT-only and uses tenant context", () => {
  assert.match(source, /withPostgresTransaction/);
  assert.match(source, /businessId: EXPECTED\.businessId/);
  assert.doesNotMatch(source, /\b(INSERT|UPDATE|DELETE|UPSERT|CREATE|ALTER|DROP)\b/i);
  assert.doesNotMatch(source, /rlsBypass/);
});

test("baseline inspector distinguishes tenant scope from global state verification", () => {
  assert.match(source, /verificationScope: "tenant-scoped"/);
  assert.match(source, /globalStateVersion: null/);
  assert.match(source, /process\.exitCode = 2/);
  assert.match(source, /tenant-ownership-or-funding-mismatch/);
});
