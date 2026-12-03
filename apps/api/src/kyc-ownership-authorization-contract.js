// Offline/design contract only. Not imported by startup or operational routes.
export const KYC_OWNERSHIP_CONTRACT_VERSION = 1;

const required = (value, name) => {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${name} is required.`);
  return value;
};

export function validateUserKycAccess({ actorUserId, subjectUserId, operation, specializedAuthority = false }) {
  required(actorUserId, "actorUserId"); required(subjectUserId, "subjectUserId"); required(operation, "operation");
  if (actorUserId !== subjectUserId && !specializedAuthority) throw new Error("User KYC access is not authorized.");
  return Object.freeze({ subjectType: "user", subjectUserId, operation });
}

export function validateCompanyKycAccess({ actorUserId, businessId, companyId, company, membership, operation, specializedAuthority = false }) {
  required(actorUserId, "actorUserId"); required(businessId, "businessId"); required(companyId, "companyId"); required(operation, "operation");
  if (!company || company.id !== companyId || company.businessId !== businessId) throw new Error("Company KYC parent relationship is invalid.");
  if (!specializedAuthority && (!membership || membership.userId !== actorUserId || membership.companyId !== companyId || membership.businessId !== businessId || membership.status !== "active")) throw new Error("Active company membership is required for Company KYC.");
  return Object.freeze({ subjectType: "company", actorUserId, businessId, companyId, operation });
}

export function validateKycDocumentReference({ document, subjectType, userId, companyId }) {
  if (!document || document.subjectType !== subjectType) throw new Error("KYC document subject type is invalid.");
  if (subjectType === "user" && document.userId !== userId) throw new Error("KYC document user ownership is invalid.");
  if (subjectType === "company" && document.companyId !== companyId) throw new Error("KYC document company ownership is invalid.");
  return true;
}

export function validateProviderEvent({ event, request, subjectType, userId, companyId }) {
  if (!event || !request || event.provider !== request.provider || event.externalEventId !== request.externalEventId || event.subjectType !== subjectType) throw new Error("Provider event is not bound to the verification request.");
  if (subjectType === "user" && event.userId !== userId) throw new Error("User provider event ownership is invalid.");
  if (subjectType === "company" && event.companyId !== companyId) throw new Error("Company provider event ownership is invalid.");
  return true;
}

export function validateKycTransition({ from, to, authorized }) {
  const transitions = { not_submitted: ["draft", "submitted"], draft: ["submitted"], submitted: ["under_review", "rejected"], under_review: ["verified", "rejected", "resubmission_required"], rejected: ["resubmission_required"], resubmission_required: ["submitted"], verified: ["expired", "revoked"], expired: ["resubmission_required"], revoked: ["resubmission_required"] };
  if (!authorized || !transitions[from]?.includes(to)) throw new Error("KYC lifecycle transition is not authorized.");
  return true;
}

export function buildKycChildEnvironment(source = process.env) {
  const allowed = ["SystemRoot", "WINDIR", "PATH", "PATHEXT", "LANG", "LC_ALL"];
  return Object.fromEntries(allowed.filter((key) => source[key]).map((key) => [key, source[key]]));
}
