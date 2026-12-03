import test from "node:test";
import assert from "node:assert/strict";
import { createKyc4bPostgresProvisioner } from "../scripts/lib/kyc-4b-postgres-provisioner.mjs";

test("provisioner requires explicit launcher identity", async () => {
  const provision = createKyc4bPostgresProvisioner({ execFile: async () => ({}) });
  await assert.rejects(() => provision({ registerResource: () => {} }), /explicit approved run identity/);
});

test("readiness uses running-state, TCP pg_isready and SQL identity probe", async () => {
  const calls = [];
  const provision = createKyc4bPostgresProvisioner({ execFile: async (_file, args) => { calls.push(args); if (args[0] === "inspect" && args[1] === "--format") return { stdout: "true\n" }; if (args[0] === "inspect") throw new Error("missing"); if (args[0] === "port") return { stdout: "127.0.0.1:55432\n" }; if (args.includes("-At")) return { stdout: "eazinvoice_kyc_4b_r|PostgreSQL 17.6\n" }; return {}; }, maxReadyAttempts: 1 });
  const result = await provision({ runId: "run-r", databaseName: "eazinvoice_kyc_4b_r", registerResource: () => {} });
  assert.equal(result.port, 55432);
  assert.ok(calls.some((args) => args.includes("pg_isready") && args.includes("127.0.0.1")));
  assert.ok(calls.some((args) => args.includes("-At") && args.some((arg) => String(arg).includes("current_database()"))));
});
