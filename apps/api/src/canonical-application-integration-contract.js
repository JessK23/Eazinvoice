// Offline/design contract only. Not imported by startup or operational routes.
export const CANONICAL_INTEGRATION_CONTRACT_VERSION = 1;
const req = (v, n) => { if (typeof v !== "string" || !v) throw new Error(`${n} is required.`); return v; };

export function selectCompany({ userId, businessId, companyId, company, membership, operation }) {
  req(userId, "userId"); req(businessId, "businessId"); req(companyId, "companyId"); req(operation, "operation");
  if (!company || company.id !== companyId || company.businessId !== businessId || !["pending", "active"].includes(company.lifecycleStatus)) throw new Error("Company selection is invalid.");
  if (!membership || membership.userId !== userId || membership.businessId !== businessId || membership.companyId !== companyId || membership.status !== "active") throw new Error("Active company membership is required.");
  return Object.freeze({ userId, businessId, companyId, operation });
}

export function authorizeOperation({ selection, capability, operation, entitlement = true }) {
  if (!selection || !capability || capability.userId !== selection.userId || capability.businessId !== selection.businessId || capability.companyId !== selection.companyId || capability.operation !== operation) throw new Error("Company operation authorization is invalid.");
  if (!entitlement) throw new Error("Company entitlement is not eligible.");
  return true;
}

export function buildTransactionPlan({ selection, capability, operation }) {
  authorizeOperation({ selection, capability, operation });
  return Object.freeze({ phase: "authorize-before-sql", selection, capabilityId: capability.capabilityId, operation, cleanup: "rollback-or-commit-then-clear-and-release" });
}

export function invalidateCompanyContext(previous, next) {
  if (!previous || !next || previous.companyId === next.companyId) throw new Error("Company switch requires a distinct fresh context.");
  return Object.freeze({ invalidatedCompanyId: previous.companyId, selectedCompanyId: next.companyId, requiresFreshCapability: true });
}

export function validateSeatReservation({ plan, reserved, activeMembers, pendingInvitations, owner = false }) {
  const limits = { free: 0, standard: 0, pro: 2, business: 4 };
  if (!(plan in limits) || owner || reserved < 0 || activeMembers < 0 || pendingInvitations < 0) throw new Error("Seat state is invalid.");
  if (reserved !== activeMembers + pendingInvitations) throw new Error("Seat reservation count is inconsistent.");
  return reserved <= limits[plan];
}
