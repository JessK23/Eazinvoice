import test from "node:test";
import assert from "node:assert/strict";
import { PROPOSED_TARGET } from "../scripts/phase-3a-upgrade-rehearsal.mjs";
import { createDockerRuntime, createPostgresRuntime, requireAuthorizedCli } from "../scripts/phase-3a-upgrade-runtime.mjs";

test("runtime authorization requires explicit CLI flag and environment gate", () => {
  assert.throws(() => requireAuthorizedCli(["node", "runner", "--execute"], { PHASE3A_EXECUTION_APPROVED: "true" }), /--authorize-a1/);
  assert.throws(() => requireAuthorizedCli(["node", "runner", "--execute", "--authorize-a1"], {}), /PHASE3A_EXECUTION_APPROVED/);
  assert.doesNotThrow(() => requireAuthorizedCli(["node", "runner", "--execute", "--authorize-a1"], { PHASE3A_EXECUTION_APPROVED: "true" }));
});

test("Docker runtime checks digest, port and named resources before creation", async () => {
  const calls = [];
  const docker = async (_command, args) => {
    calls.push(args);
    if (args[0] === "image") return { stdout: PROPOSED_TARGET.image };
    return { stdout: "" };
  };
  const runtime = createDockerRuntime({ target: PROPOSED_TARGET, image: PROPOSED_TARGET.image, secretFile: "ignored-secret.env", docker, portProbe: async () => false });
  await runtime.preflight();
  await runtime.create();
  assert.equal(calls.some((args) => args.includes("--env-file") && args.includes("ignored-secret.env")), true);
  assert.equal(calls.some((args) => args.includes(PROPOSED_TARGET.container)), true);
});

test("Docker runtime refuses creation without a restricted secret file", async () => {
  const docker = async (_command, args) => ({ stdout: args[0] === "image" ? PROPOSED_TARGET.image : "" });
  const runtime = createDockerRuntime({ target: PROPOSED_TARGET, image: PROPOSED_TARGET.image, docker, portProbe: async () => false });
  await runtime.preflight();
  await assert.rejects(() => runtime.create(), /secret file/);
});

test("PostgreSQL runtime rejects non-exact connection targets", () => {
  assert.throws(() => createPostgresRuntime({ target: PROPOSED_TARGET, connectionString: "postgresql://user:pass@127.0.0.1:5432/other" }), /connection target mismatch/);
});
