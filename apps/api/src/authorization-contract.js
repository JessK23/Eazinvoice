/** Central, dependency-injected application authorization contract. */
const PERMISSIONS = Object.freeze({ READ: "company:read", ACCOUNTING_READ: "accounting:read", ACCOUNTING_WRITE: "accounting:write", TEAM_MANAGE: "team:manage", SETTINGS_MANAGE: "settings:manage" });
const ROLE_PERMISSIONS = Object.freeze({ owner: new Set(Object.values(PERMISSIONS)), admin: new Set(Object.values(PERMISSIONS)), accountant: new Set([PERMISSIONS.READ, PERMISSIONS.ACCOUNTING_READ, PERMISSIONS.ACCOUNTING_WRITE]), viewer: new Set([PERMISSIONS.READ, PERMISSIONS.ACCOUNTING_READ]) });
const DENIED_STATUSES = new Set(["suspended", "removed", "pending", "invited", "expired"]);
export { PERMISSIONS };
export class AuthorizationError extends Error { constructor(code, message) { super(message); this.name = "AuthorizationError"; this.code = code; this.statusCode = code === "AUTHENTICATION_REQUIRED" ? 401 : 403; } }
function requiredId(value, label) { const id = String(value || "").trim(); if (!id) throw new AuthorizationError("MISSING_CONTEXT", `${label} is required.`); return id; }
function validDate(value) { if (value === undefined || value === null || value === "") return null; const date = new Date(value); if (Number.isNaN(date.getTime())) throw new AuthorizationError("INVALID_MEMBERSHIP", "Membership expiry is invalid."); return date; }
function isActiveMembership(membership, now) { const status = String(membership?.status || "").trim().toLowerCase(); if (status !== "active" || DENIED_STATUSES.has(status)) return false; const expiry = validDate(membership.expiresAt ?? membership.expirationDate ?? membership.invitationExpiresAt); return !expiry || expiry.getTime() > now.getTime(); }
function assertPermission(permission) { if (!Object.values(PERMISSIONS).includes(permission)) throw new AuthorizationError("UNKNOWN_PERMISSION", "The requested permission is not supported."); }
function hasPermission(membership, permission) { const rolePermissions = ROLE_PERMISSIONS[String(membership.role || "").trim().toLowerCase()]; return Boolean(rolePermissions?.has(permission) || (Array.isArray(membership.permissions) && membership.permissions.includes(permission))); }
function normalizeVerifiedSession(session) { if (!session || typeof session !== "object" || session.valid !== true || !session.userId || !session.sessionId) throw new AuthorizationError("AUTHENTICATION_REQUIRED", "A verified authenticated session is required."); return { userId: requiredId(session.userId, "Verified user ID"), sessionId: requiredId(session.sessionId, "Verified session ID") }; }
export function createAuthorizationResolver({ findCompany, findMembership, verifySession, verifyTrustedPrincipal, findUser, now = () => new Date() } = {}) {
  if (typeof findCompany !== "function") throw new Error("Authorization resolver requires a company lookup.");
  if (typeof findMembership !== "function") throw new Error("Authorization resolver requires a membership lookup.");
  if (typeof verifySession !== "function") throw new Error("Authorization resolver requires a server-side session verifier.");
  if (typeof verifyTrustedPrincipal !== "function") throw new Error("Authorization resolver requires a trusted-principal verifier.");
  if (typeof findUser !== "function") throw new Error("Authorization resolver requires an authoritative user lookup.");
  if (typeof now !== "function") throw new Error("Authorization resolver requires a clock.");
  return Object.freeze({
    async authorizeCompany({ sessionToken, businessId, permission = PERMISSIONS.READ } = {}) {
      assertPermission(permission); const session = normalizeVerifiedSession(await verifySession(sessionToken)); const actor = await findUser(session.userId);
      if (!actor || String(actor.accountStatus || actor.account_status || "").trim().toLowerCase() !== "active") throw new AuthorizationError("ACCOUNT_NOT_ACTIVE", "The authenticated account is not active.");
      const selectedBusinessId = requiredId(businessId, "Company ID"); const company = await findCompany(selectedBusinessId);
      if (!company || String(company.id || "").trim() !== selectedBusinessId) throw new AuthorizationError("COMPANY_NOT_FOUND", "The selected company does not exist.");
      if (String(company.status || "").trim().toLowerCase() !== "active") throw new AuthorizationError("COMPANY_INACTIVE", "The selected company is not active.");
      const verifiedCompany = Object.freeze({
        id: selectedBusinessId,
        businessId: selectedBusinessId,
        name: company.name,
        legalName: company.legalName || company.legal_name || company.name,
        status: company.status,
        ...(company.record && typeof company.record === "object" ? company.record : {}),
      });
      if (String(company.ownerUserId || company.owner_user_id || "").trim() === session.userId) return Object.freeze({ actorUserId: session.userId, businessId: selectedBusinessId, authority: "company-owner", permission, sessionId: session.sessionId, user: Object.freeze({ ...actor }), company: verifiedCompany });
      const membership = await findMembership({ businessId: selectedBusinessId, userId: session.userId });
      if (!membership || String(membership.businessId || selectedBusinessId).trim() !== selectedBusinessId || String(membership.userId || membership.acceptedUserId || session.userId).trim() !== session.userId || !isActiveMembership(membership, now())) throw new AuthorizationError("MEMBERSHIP_NOT_AUTHORIZED", "The authenticated user is not an active member of this company.");
      if (!hasPermission(membership, permission)) throw new AuthorizationError("PERMISSION_DENIED", "The company membership does not grant this permission.");
      return Object.freeze({ actorUserId: session.userId, businessId: selectedBusinessId, authority: "company-membership", role: membership.role, permission, sessionId: session.sessionId, user: Object.freeze({ ...actor }), company: verifiedCompany });
    },
    async authorizeTrustedOperation({ sessionToken, businessId, operation, providerEvidence } = {}) {
      if (!operation || typeof operation !== "string") throw new AuthorizationError("TRUSTED_AUTHORIZATION_REQUIRED", "A known trusted operation is required.");
      const principal = await verifyTrustedPrincipal({ sessionToken, businessId, operation, providerEvidence });
      if (!principal || principal.valid !== true || principal.businessId !== businessId || !principal.operations?.includes(operation) || !principal.systemId) throw new AuthorizationError("TRUSTED_AUTHORIZATION_REQUIRED", "Verified trusted-system authority is required.");
      return Object.freeze({ businessId, authority: "trusted-system", operation, systemId: principal.systemId, auditId: principal.auditId || null });
    },
  });
}

export function createServerSessionVerifier({ getSession } = {}) {
  if (typeof getSession !== "function") throw new Error("Server session verifier requires the existing session store.");
  return async (token) => {
    const session = String(token || "").trim();
    if (!session) return null;
    const user = await getSession(session);
    if (!user?.id) return null;
    return { valid: true, userId: user.id, sessionId: session };
  };
}
