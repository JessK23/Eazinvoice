// Candidate security module. Not imported by operational startup or routes.
// Ed25519 verification is performed only with an explicitly supplied public key.
import { createPublicKey, verify } from "node:crypto";

function required(value, name) { if (typeof value !== "string" || value.length === 0) throw new Error(`${name} is required.`); return value; }
function canonical(value) { if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`; if (value && typeof value === "object") return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`; return JSON.stringify(value); }
export function verifyCompanyCapability({ capability, publicKeyPem, selection, now = Date.now(), replayStore, authorizationVersion }) {
  if (!capability || typeof capability !== "object") throw new Error("Capability is required.");
  for (const key of ["capabilityId","userId","businessId","companyId","operation","audience","purpose","issuedAt","expiresAt","authorizationVersion","nonce","signature"]) required(String(capability[key] ?? ""), key);
  if (!publicKeyPem || !selection || capability.userId !== selection.userId || capability.businessId !== selection.businessId || capability.companyId !== selection.companyId || capability.operation !== selection.operation) throw new Error("Capability scope mismatch.");
  if (capability.audience !== "eazinvoice-company" || capability.purpose !== "company-accounting") throw new Error("Capability audience or purpose is invalid.");
  if (Number(capability.expiresAt) <= now || Number(capability.issuedAt) > now) throw new Error("Capability time window is invalid.");
  if (authorizationVersion !== undefined && String(capability.authorizationVersion) !== String(authorizationVersion)) throw new Error("Capability authorization version is stale.");
  if (replayStore?.has(capability.nonce)) throw new Error("Capability nonce has already been used.");
  const { signature, ...unsigned } = capability;
  let valid = false; try { valid = verify(null, Buffer.from(canonical(unsigned)), createPublicKey(publicKeyPem), Buffer.from(signature, "base64url")); } catch { valid = false; }
  if (!valid) throw new Error("Capability proof is invalid.");
  replayStore?.add(capability.nonce); return true;
}
