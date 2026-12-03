// Offline/design contract only. This module is intentionally not imported by server startup.
export const COMPANY_AUTH_CONTRACT_VERSION = 1;
function required(value, name) { if (typeof value !== "string" || value.length === 0) throw new Error(`${name} is required.`); return value; }
export function validateCompanySelection({ userId, businessId, companyId, company, membership, isParentOwner = false, operation }) {
  required(userId, "userId"); required(businessId, "businessId"); required(companyId, "companyId"); required(operation, "operation");
  if (!company || company.id !== companyId || company.businessId !== businessId) throw new Error("Company is not part of the selected business.");
  if (!['pending', 'active'].includes(company.lifecycleStatus)) throw new Error("Company is not eligible for authorization.");
  if (!isParentOwner && (!membership || membership.userId !== userId || membership.companyId !== companyId || membership.businessId !== businessId || membership.status !== "active")) throw new Error("Active company membership is required.");
  return { userId, businessId, companyId, operation };
}
export function validateCompanyCapability({ capability, selection, verifier, now = Date.now(), replayStore }) {
  if (!capability || typeof capability !== "object") throw new Error("Company capability is required.");
  for (const field of ["capabilityId", "userId", "businessId", "companyId", "audience", "purpose", "operation", "issuedAt", "expiresAt", "nonce", "authorizationVersion"]) required(String(capability[field] ?? ""), field);
  if (!selection || capability.userId !== selection.userId || capability.businessId !== selection.businessId || capability.companyId !== selection.companyId || capability.operation !== selection.operation) throw new Error("Capability identity or operation mismatch.");
  if (capability.audience !== "eazinvoice-company" || capability.purpose !== "company-accounting") throw new Error("Capability audience or purpose is invalid.");
  if (Number(capability.expiresAt) <= now || Number(capability.issuedAt) > now) throw new Error("Capability is expired or not yet valid.");
  if (typeof verifier !== "function" || verifier(capability) !== true) throw new Error("Capability proof is invalid.");
  if (replayStore?.has(capability.nonce)) throw new Error("Capability nonce has already been used.");
  replayStore?.add(capability.nonce); return true;
}
export function buildTransactionContext(selection, capability) {
  validateCompanySelection({ ...selection, operation: selection.operation });
  if (capability.companyId !== selection.companyId || capability.businessId !== selection.businessId || capability.userId !== selection.userId) throw new Error("Transaction context does not match capability.");
  return Object.freeze({ userId: selection.userId, businessId: selection.businessId, companyId: selection.companyId, capabilityId: capability.capabilityId, authorizationVersion: capability.authorizationVersion });
}
export function buildTenantChildEnvironment(source = process.env) {
  const allowed = ["SystemRoot", "WINDIR", "PATH", "PATHEXT", "LANG", "LC_ALL"];
  return Object.fromEntries(allowed.filter((key) => source[key]).map((key) => [key, source[key]]));
}
