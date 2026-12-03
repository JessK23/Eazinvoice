import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { withPostgresTransaction } from "../apps/api/src/postgres.js";

const sourceFiles = [
  "apps/api/src/postgres.js",
  "apps/api/src/postgres-entitlements.js",
  "apps/api/src/postgres-write-footprint.js",
  "apps/api/src/postgres-state.js",
  "scripts/postgres-import-json.mjs",
  "scripts/postgres-sync-core.mjs",
  "scripts/postgres-verify-core.mjs",
  "scripts/postgres-verify-entitlements.mjs",
  "scripts/postgres-p21b-validate.mjs",
];

test("application and operational source contains no executable app.rls_bypass setter", async () => {
  for (const file of sourceFiles) {
    const source = await readFile(file, "utf8");
    assert.doesNotMatch(source, /set_config\(\s*['"]app\.rls_bypass['"]/i, file);
  }
});

test("legacy transaction bypass option fails closed before acquiring a client", async () => {
  let connected = false;
  const pool = { connect: async () => { connected = true; throw new Error("must not connect"); } };
  await assert.rejects(
    () => withPostgresTransaction(async () => {}, { pool, rlsBypass: true }),
    /RLS bypass is not supported/i,
  );
  assert.equal(connected, false);
});

test("rollback-only service context does not set a bypass flag", async () => {
  const source = await readFile("apps/api/src/postgres-write-footprint.js", "utf8");
  assert.doesNotMatch(source, /app\.rls_bypass/);
});
