import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../scripts/session-expire-harness.mjs", import.meta.url), "utf8");

test("expiry harness does not accept command-line token arguments", () => {
  assert.equal(source.includes("process.argv"), false);
  assert.match(source, /process\.stdin/);
});

test("expiry harness requires test guard, loopback PostgreSQL and marker", () => {
  assert.match(source, /EAZINVOICE_E2E_EXPIRY_HARNESS/);
  assert.match(source, /hostname !== \"127\.0\.0\.1\"/);
  assert.match(source, /EAZINVOICE_E2E_PG_MARKER/);
});

test("expiry harness emits sanitized status only", () => {
  assert.match(source, /EXPIRY_HARNESS_PASS/);
  assert.match(source, /replace\(\/\[\\r\\n\]\+\/g/);
});
