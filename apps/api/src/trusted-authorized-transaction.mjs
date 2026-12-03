// Candidate-only transaction boundary. Not imported by operational routes.
export async function runTrustedAuthorizedTransaction({ client, capability, verifier, operation }) {
  if (!client?.query || !client?.release || typeof verifier !== "function" || typeof operation !== "function") throw new Error("Trusted transaction dependencies are required.");
  if (!verifier(capability)) throw new Error("Capability proof is invalid.");
  let began = false; let committed = false;
  try {
    await client.query("BEGIN"); began = true;
    const functionName = capability.replayPolicy === "single_use_mutation" || capability.replayPolicy === "specialized_single_use" ? "eazinvoice_consume_mutation_capability" : "eazinvoice_validate_capability";
    const values = capability.replayPolicy === "single_use_mutation" || capability.replayPolicy === "specialized_single_use" ? [capability.capabilityId, capability.credential, capability.userId, capability.businessId, capability.companyId, capability.operation, capability.resourceScope, capability.audience, capability.purpose, capability.authorizationVersion, capability.nonce, capability.requestDigest] : [capability.capabilityId, capability.credential, capability.userId, capability.businessId, capability.companyId, capability.operation, capability.resourceScope, capability.audience, capability.purpose, capability.authorizationVersion, capability.nonce];
    const result = await client.query({ text: `SELECT ${functionName}(${values.map((_, i) => `$${i + 1}`).join(",")}) AS authorized`, values });
    if (result.rows?.[0]?.authorized !== true) throw new Error("Database capability validation failed.");
    const context = await client.query({ text: "SELECT eazinvoice_establish_transaction_context($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) AS established", values: [capability.contextId, capability.capabilityId, capability.credential, capability.userId, capability.businessId, capability.companyId, capability.operation, capability.resourceScope, capability.audience, capability.purpose, capability.authorizationVersion, capability.nonce] });
    if (context.rows?.[0]?.established !== true) throw new Error("Database transaction context establishment failed.");
    const value = await operation(client); await client.query("COMMIT"); committed = true; return value;
  } catch (error) { if (began && !committed) { try { await client.query("ROLLBACK"); } catch { client.destroy?.(); } } throw error; }
  finally { if (!client.destroyed) client.release(); }
}
