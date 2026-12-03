import test from "node:test";
import assert from "node:assert/strict";
import { buildKyc4bProvisionCommands, classifyDockerInspectFailure, createKyc4bOwnedCleanup, createKyc4bPostgresProvisioner } from "../scripts/lib/kyc-4b-postgres-provisioner.mjs";

test("provision commands use PostgreSQL 17, owned labels, restricted roles and no ambient URL", () => {
  const commands = buildKyc4bProvisionCommands({ container: "eazinvoice-kyc-4b-a1", database: "eazinvoice_kyc_4b_a1", runId: "run-a1", postgresPassword: "secret", runtimePassword: "runtime-secret", brokerPassword: "broker-secret" });
  assert.equal(commands[0].args.at(-1), "postgres:17");
  assert.ok(commands[0].args.includes("eazinvoice.kyc4b.run=run-a1"));
  assert.match(commands[1].args.join(" "), /eazinvoice_tenant_runtime/);
  assert.doesNotMatch(commands.map((c) => c.args.join(" ")).join(" "), /DATABASE_URL|EAZINVOICE_SESSION_DATABASE_URL/);
});

test("provisioner rejects protected targets and requires collision inspection", async () => {
  const calls = []; const provision = createKyc4bPostgresProvisioner({ execFile: async (file, args) => { calls.push({ file, args }); return { stdout: "" }; } });
  await assert.rejects(() => provision({ runId: "run-a1", databaseName: "eazinvoice", registerResource() {} }), /Protected/);
  await assert.rejects(() => provision({ runId: "run-a1", databaseName: "eazinvoice_kyc_4b_a1", registerResource() {} }), /collision detected/);
  assert.equal(calls[1].args[0], "inspect");
});

test("cleanup requires matching ownership and verifies removal", async () => {
  const calls = [];
  const cleanup = createKyc4bOwnedCleanup({ execFile: async (file, args) => { calls.push(args); if (args[0] === "inspect" && args[1] === "--format") return { stdout: "run-a1\n" }; if (args[0] === "inspect") { const error = new Error("No such container"); error.code = 1; error.stderr = "Error response from daemon: no such container"; throw error; } return {}; } });
  const result = await cleanup({ container: "eazinvoice-kyc-4b-a1", runId: "run-a1" });
  assert.deepEqual(result.removedResources, [{ id: "eazinvoice-kyc-4b-a1", type: "container", runId: "run-a1", ownershipLabel: "eazinvoice.kyc4b.run=run-a1" }]); assert.deepEqual(result.remainingResources, []); assert.equal(calls[1][0], "rm");
});

test("cleanup rejects ownership mismatch", async () => {
  const cleanup = createKyc4bOwnedCleanup({ execFile: async () => ({ stdout: "other-run\n" }) });
  await assert.rejects(() => cleanup({ container: "eazinvoice-kyc-4b-a1", runId: "run-a1" }), /Ownership label mismatch/);
});

test("cleanup classifies Docker inspection failures as unverified", async () => {
  const cleanup = createKyc4bOwnedCleanup({ execFile: async (_file, args) => { if (args[0] === "inspect" && args[1] === "--format") return { stdout: "run-a1\n" }; if (args[0] === "inspect") throw new Error("permission denied"); return {}; } });
  await assert.rejects(() => cleanup({ container: "eazinvoice-kyc-4b-a1", runId: "run-a1" }), /UNVERIFIED/);
});

test("Docker absence classification is strict and fail-closed", () => {
  assert.equal(classifyDockerInspectFailure({ code: 1, stderr: "Error response from daemon: no such container" }).state, "ABSENT");
  assert.equal(classifyDockerInspectFailure({ code: 1, stderr: "Error response from daemon: no such container: eazinvoice-stage1e-run-a1" }, "eazinvoice-stage1e-run-a1").state, "ABSENT");
  assert.equal(classifyDockerInspectFailure({ code: 1, stderr: "Error response from daemon: no such container: other" }, "eazinvoice-stage1e-run-a1").state, "UNVERIFIED");
  for (const error of [{ code: 1, stderr: "not found" }, { code: 1, stderr: "permission denied" }, { code: 125, stderr: "daemon unavailable" }, { code: 1, stderr: "" }, { code: 1, stderr: "Error response from daemon: no such object" }]) assert.equal(classifyDockerInspectFailure(error).state, "UNVERIFIED");
});

test("durable Stage 1E intent is mandatory and fail-closed", async () => {
  const calls = [];
  const provision = createKyc4bPostgresProvisioner({ execFile: async (_file, args) => { calls.push(args[0]); return {}; } });
  await assert.rejects(() => provision({ runId: "run-durable", databaseName: "eazinvoice_stage1e_durable", containerName: "eazinvoice-stage1e-durable", ownershipLabel: "eazinvoice.stage1e.run=run-durable", requireDurableIntent: true, registerResource: () => {} }), /Durable ownership-intent/);
  assert.equal(calls.includes("run"), false);
  await assert.rejects(() => provision({ runId: "run-durable", databaseName: "eazinvoice_stage1e_durable", containerName: "eazinvoice-stage1e-durable", ownershipLabel: "eazinvoice.stage1e.run=run-durable", requireDurableIntent: true, registerResource: () => {}, persistOwnershipIntent: async () => ({ persisted: false }) }), /not confirmed/);
  assert.equal(calls.includes("run"), false);
});

test("provisioner registers durable ownership intent before Docker run", async () => {
  const calls = []; const registered = [];
  const provision = createKyc4bPostgresProvisioner({ maxReadyAttempts: 1, execFile: async (_file, args) => { calls.push(args[0]); if (args[0] === "inspect" && args[1] === "--format") return { stdout: "true\n" }; if (args[0] === "inspect") throw new Error("No such container"); if (args[0] === "exec" && args.includes("pg_isready")) return {}; if (args[0] === "exec" && args.includes("psql")) return { stdout: "eazinvoice_kyc_4b_intent|PostgreSQL 17.6\n" }; if (args[0] === "port") return { stdout: "127.0.0.1:55991\n" }; return {}; } });
  await provision({ runId: "run-intent", databaseName: "eazinvoice_kyc_4b_intent", registerResource: (r) => registered.push(r) });
  assert.equal(registered[0].state, "INTENDED"); assert.equal(calls.indexOf("run") > calls.indexOf("inspect"), true);
});

test("provisioner invokes version, collision, create, readiness, roles and port in order", async () => {
  const calls = []; const registered = [];
  const provision = createKyc4bPostgresProvisioner({ maxReadyAttempts: 2, sleep: async () => {}, execFile: async (file, args) => { calls.push(args); if (args[0] === "inspect" && args[1] === "--format") return { stdout: "true\n" }; if (args[0] === "inspect") throw new Error("No such container"); if (args[0] === "port") return { stdout: "0.0.0.0:55991\n" }; if (args.includes("-At")) return { stdout: "eazinvoice_kyc_4b_r17|PostgreSQL 17.6\n" }; return { stdout: "" }; } });
  const result = await provision({ runId: "run-r17", databaseName: "eazinvoice_kyc_4b_r17", registerResource: (resource) => registered.push(resource) });
  assert.equal(result.port, 55991); assert.equal(registered.length, 1); assert.deepEqual({ id: registered[0].id, type: registered[0].type }, { id: result.container, type: "container" });
  assert.equal(calls[0][0], "version"); assert.equal(calls[1][0], "inspect"); assert.equal(calls[2][0], "run"); assert.equal(calls[3][0], "inspect"); assert.equal(calls[4][0], "exec"); assert.equal(calls.at(-2)[0], "exec"); assert.equal(calls.at(-1)[0], "port");
});

test("provisioner cleans registered container when readiness times out", async () => {
  const calls = []; let cleaned = false;
  const provision = createKyc4bPostgresProvisioner({ maxReadyAttempts: 1, execFile: async (_file, args) => { calls.push(args); if (args[0] === "inspect") throw new Error("No such container"); if (args[0] === "exec") throw new Error("not ready"); return {}; } });
  await assert.rejects(() => provision({ runId: "run-timeout", databaseName: "eazinvoice_kyc_4b_timeout", registerResource: () => { cleaned = true; } }), /readiness timeout/); assert.equal(cleaned, true);
});
