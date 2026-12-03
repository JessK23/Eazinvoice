// Candidate-only trusted broker contract. Not imported by operational routes.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { canonicalRequestDigest, operationDefinition } from './trusted-capability-contract.mjs';

export async function issueTrustedCapability({ client, authorityResolver, request, now = Date.now(), ttlMs = 60_000 }) {
  if (!client?.query || typeof authorityResolver !== "function") throw new Error("Trusted issuer dependencies are required.");
  const authority = await authorityResolver({ userId: request?.userId, sessionId: request?.sessionId, businessId: request?.businessId, companyId: request?.companyId, operation: request?.operation, resourceScope: request?.resourceScope });
  if (!authority?.authorized || authority.userId !== request.userId || authority.businessId !== request.businessId || authority.companyId !== request.companyId || authority.operation !== request.operation) throw new Error("Capability issuance is unauthorized.");
  if (!authority.authorizationVersion || !authority.audience || !authority.purpose) throw new Error("Capability authority is incomplete.");
  const issuedAt = now; const expiresAt = now + ttlMs; if (!Number.isSafeInteger(expiresAt) || ttlMs <= 0 || ttlMs > 300_000) throw new Error("Capability lifetime is invalid.");
  const definition = operationDefinition(authority.operation);
  const replayPolicy = definition.replayPolicy;
  const requestDigest = replayPolicy === 'reusable_read' ? null : canonicalRequestDigest({ ...request, authorizationVersion: authority.authorizationVersion, audience: authority.audience, purpose: authority.purpose });
  const capabilityId = randomUUID(); const nonce = randomBytes(32).toString("base64url"); const credential = randomBytes(32).toString("base64url");
  const credentialHash = createHash("sha256").update(credential, "utf8").digest();
  await client.query({ text: "SELECT eazinvoice_issue_capability($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)", values: [capabilityId, authority.userId, authority.businessId, authority.companyId, authority.operation, authority.resourceScope, authority.audience, authority.purpose, authority.authorizationVersion, new Date(issuedAt), new Date(expiresAt), nonce, credentialHash, authority.issuerRef, replayPolicy, requestDigest] });
  return Object.freeze({ capabilityId, contextId: randomUUID(), credential, nonce, replayPolicy, requestDigest, userId: authority.userId, businessId: authority.businessId, companyId: authority.companyId, operation: authority.operation, resourceScope: authority.resourceScope, audience: authority.audience, purpose: authority.purpose, issuedAt, expiresAt, authorizationVersion: authority.authorizationVersion });
}
