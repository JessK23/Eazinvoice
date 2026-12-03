import test from "node:test";
import assert from "node:assert/strict";
import { runStage1eAccounting } from "../scripts/stage-1e-accounting-runner.mjs";

test("execute mode fails closed when mandatory attestation handler is absent", async () => {
  const target = { runId: "run-a1", database: "eazinvoice_stage1e_a1", container: "eazinvoice-stage1e-a1", ownershipLabel: "eazinvoice.stage1e.run=run-a1", owned: true, production: false, existingResource: false };
  const handlers = Object.fromEntries(["preflight", "provision", "roles", "migrate", "fixture", "startServer", "httpAccounting", "postgresAssertions", "concurrencyRollback", "cleanup"].map((name) => [name, async () => ({ verified: true, target })]));
  await assert.rejects(() => runStage1eAccounting({ target: { ...target, requireAttestation: true }, handlers, mode: "execute", authorization: true }), /mandatory PowerShell target-attestation checkpoint/);
});
