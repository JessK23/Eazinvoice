import crypto from "node:crypto";
import { compareRegistryVersions, verifySignedRegistry } from "./accounting-migration-runner.mjs";

const SERVICE_BRAND = Symbol("test-only-approval-service");

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

function fail(message, code) { const error = new Error(message); error.code = code; throw error; }

export function createTestOnlyApprovalService({ approvals = [], identities = {}, serviceKeyPair, trustBoundary } = {}) {
  if (!serviceKeyPair || !serviceKeyPair.privateKey || !serviceKeyPair.publicKey) throw new Error("Test-only service key pair is required.");
  if (!trustBoundary || trustBoundary.testOnly !== true || !trustBoundary.signedRegistryArtifact || !trustBoundary.registryRootKeys || !trustBoundary.minimumRegistryVersion || !trustBoundary.receiptKeys || !trustBoundary.serviceIdentity) throw new Error("Independent test trust boundary is required.");
  const registry = verifySignedRegistry({ artifact: trustBoundary.signedRegistryArtifact, rootKeys: trustBoundary.registryRootKeys, minimumRegistryVersion: trustBoundary.minimumRegistryVersion });
  if (compareRegistryVersions(trustBoundary.signedRegistryArtifact.payload.registryVersion, trustBoundary.minimumRegistryVersion) < 0) throw new Error("Trusted registry rollback rejected.");
  const approvalMap = new Map(approvals.map((approval) => [approval.payload.approvalId, structuredClone(approval)]));
  const consumed = new Map(); const audit = []; const receipts = new Set();
  const service = {
    [SERVICE_BRAND]: true,
    testOnly: true,
    consumeApproval({ request, auth } = {}) {
      const identity = identities[auth?.identity]; if (!identity || !identity.operations?.includes("consume")) fail("Requester is not authorized.", "UNAUTHORIZED");
      if (!request || request.protocolVersion !== 1 || !request.approval || !request.approval.payload || !request.requestNonce) fail("Malformed consumption request.", "INVALID_REQUEST");
      const payload = request.approval.payload; const approval = approvalMap.get(payload.approvalId); const approvalKey = registry.keys[payload.keyId];
      if (!approval || !approvalKey || !approvalKey.valid || approvalKey.revoked || approvalKey.operation !== "accounting-migration-acceptance" || !crypto.verify(null, Buffer.from(canonical(payload)), approvalKey.publicKey, Buffer.from(request.approval.signature || "", "base64"))) fail("Approval is invalid.", "INVALID_APPROVAL");
      if (payload.expiresAt && Date.now() >= new Date(payload.expiresAt).getTime()) fail("Approval is expired.", "EXPIRED_APPROVAL");
      if (payload.revoked) fail("Approval is revoked.", "REVOKED_APPROVAL");
      const bindings = ["runId", "target", "ownershipLabel", "manifestSha256", "runnerSha256", "candidates"];
      for (const field of bindings) if (canonical(payload[field]) !== canonical(request[field])) fail("Approval binding mismatch.", "BINDING_MISMATCH");
      if (consumed.has(payload.approvalId)) fail("Approval is already consumed.", "ALREADY_CONSUMED");
      const record = Object.freeze({ consumptionRecordId: `${payload.approvalId}:${payload.runId}`, approvalId: payload.approvalId, runId: payload.runId, target: payload.target, manifestSha256: payload.manifestSha256, runnerSha256: payload.runnerSha256, nonce: request.requestNonce, state: "CONSUMED", committedAt: new Date().toISOString() });
      consumed.set(payload.approvalId, record); audit.push(Object.freeze({ type: "CONSUMED", recordId: record.consumptionRecordId, at: record.committedAt }));
      const receiptBody = { protocolVersion: 1, ...record, serviceIdentity: trustBoundary.serviceIdentity, receiptKeyId: trustBoundary.receiptKeyId || "receipt-test" };
      const signature = crypto.sign(null, Buffer.from(canonical(receiptBody)), serviceKeyPair.privateKey).toString("base64");
      return Object.freeze({ receipt: Object.freeze({ body: receiptBody, signature }), record });
    },
    getConsumptionStatus({ approvalId, runId, auth } = {}) {
      const identity = identities[auth?.identity]; if (!identity || !identity.operations?.includes("status")) fail("Recovery inquiry is not authorized.", "UNAUTHORIZED");
      const record = consumed.get(approvalId); if (!record || record.runId !== runId) fail("Consumption record not found.", "NOT_FOUND");
      return Object.freeze({ ...record });
    },
    submitExecutionEvidence() { fail("Evidence persistence is a future service boundary.", "NOT_IMPLEMENTED"); },
    requestReconciliation() { fail("Reconciliation requires independent authority.", "UNAUTHORIZED"); },
    snapshot() { return Object.freeze({ consumed: consumed.size, auditEvents: audit.length }); },
  };
  return Object.freeze(service);
}

export function verifyTestOnlyReceipt({ receipt, publicKey, expected } = {}) {
  if (!receipt?.body || typeof receipt.signature !== "string" || !publicKey) return false;
  if (!crypto.verify(null, Buffer.from(canonical(receipt.body)), publicKey, Buffer.from(receipt.signature, "base64"))) return false;
  for (const field of Object.keys(expected || {})) if (canonical(receipt.body[field]) !== canonical(expected[field])) return false;
  return true;
}

export function verifyTrustedTestOnlyReceipt({ receipt, trustBoundary, expected } = {}) {
  if (!trustBoundary?.testOnly || !receipt?.body || typeof receipt.signature !== "string") return false;
  const key = trustBoundary.receiptKeys[receipt.body.receiptKeyId];
  if (!key || key.revoked || key.serviceIdentity !== receipt.body.serviceIdentity) return false;
  if (!crypto.verify(null, Buffer.from(canonical(receipt.body)), key.publicKey, Buffer.from(receipt.signature, "base64"))) return false;
  for (const field of Object.keys(expected || {})) if (canonical(receipt.body[field]) !== canonical(expected[field])) return false;
  return true;
}

export function isTestOnlyApprovalService(value) { return value?.[SERVICE_BRAND] === true && value.testOnly === true; }
