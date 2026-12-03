export function validateStage1eTargetAttestation(expected = {}, actual = {}) {
  const fields = ["runId", "container", "database", "ownershipLabel"];
  for (const field of fields) {
    if (actual[field] === undefined || String(actual[field]) !== String(expected[field])) {
      throw new Error(`Provisioned target attestation mismatch: ${field}`);
    }
  }
  if (actual.owned !== true || actual.production === true || actual.existingResource === true) {
    throw new Error("Provisioned target attestation is not an owned disposable target");
  }
  if (!Number.isInteger(Number(actual.port)) || Number(actual.port) < 1 || Number(actual.port) > 65535) throw new Error("Provisioned target attestation mismatch: port");
  if (String(actual.postgresVersion || "").split(".")[0] !== "17") {
    throw new Error("Provisioned target is not PostgreSQL 17");
  }
  return { valid: true, runId: actual.runId, container: actual.container, database: actual.database, ownershipLabel: actual.ownershipLabel, port: Number(actual.port), postgresVersion: String(actual.postgresVersion) };
}
