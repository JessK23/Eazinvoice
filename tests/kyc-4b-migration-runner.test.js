import test from "node:test";
import assert from "node:assert/strict";
import { runKyc4bMigrations } from "../scripts/lib/kyc-4b-migration-runner.mjs";

test("migration runner invokes existing postgres-check migrate with setup connection", async () => {
  let call;
  const result = await runKyc4bMigrations({ connectionString: "postgres://setup:secret@127.0.0.1:55991/eazinvoice_kyc_4b_r18", execFile: async (...args) => { call = args; return { stdout: "migrated" }; } });
  assert.deepEqual(call[1].slice(-2), ["scripts/postgres-check.mjs", "--migrate"]);
  assert.equal(call[2].env.DATABASE_URL, "postgres://setup:secret@127.0.0.1:55991/eazinvoice_kyc_4b_r18");
  assert.equal(call[2].env.EAZINVOICE_SESSION_DATABASE_URL, undefined);
  assert.equal(result.target.user, "setup");
});

test("migration runner rejects protected, nonlocal and restricted-role targets", async () => {
  const execFile = async () => ({ stdout: "" });
  await assert.rejects(() => runKyc4bMigrations({ execFile, connectionString: "postgres://setup:secret@127.0.0.1/db" }), /owned KYC-4B/);
  await assert.rejects(() => runKyc4bMigrations({ execFile, connectionString: "postgres://setup:secret@remote.invalid/eazinvoice_kyc_4b_r18" }), /local/);
  await assert.rejects(() => runKyc4bMigrations({ execFile, connectionString: "postgres://eazinvoice_tenant_runtime:secret@127.0.0.1/eazinvoice_kyc_4b_r18" }), /setup role/);
});

test("migration runner does not execute without an explicit connection", async () => {
  await assert.rejects(() => runKyc4bMigrations({ execFile: async () => ({}) }), /explicit setup connection/);
});
