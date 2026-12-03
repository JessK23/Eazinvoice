import test from "node:test";
import assert from "node:assert/strict";
import { validateStage1eTargetAttestation } from "../scripts/stage-1e-target-attestation.mjs";

const expected = { runId: "run-a1", container: "eazinvoice-stage1e-a1", database: "eazinvoice_stage1e_a1", ownershipLabel: "eazinvoice.stage1e.run=run-a1", port: 55432 };
const actual = { ...expected, owned: true, production: false, existingResource: false, postgresVersion: "17.6" };

test("target attestation accepts exact owned PostgreSQL 17 target", () => assert.equal(validateStage1eTargetAttestation(expected, actual).valid, true));
for (const field of ["runId", "container", "database", "ownershipLabel", "port"]) {
  test(`target attestation rejects forged ${field}`, () => {
    const forged = { ...actual, [field]: field === "port" ? 59999 : "forged" };
    if (field === "port") forged.port = 0;
    assert.throws(() => validateStage1eTargetAttestation(expected, forged), /attestation mismatch/);
  });
}
test("target attestation rejects non-PostgreSQL-17 target", () => assert.throws(() => validateStage1eTargetAttestation(expected, { ...actual, postgresVersion: "16.4" }), /PostgreSQL 17/));
