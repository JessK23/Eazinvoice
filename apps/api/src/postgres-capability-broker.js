const ISSUE_CAPABILITY_SQL = "select public.eazinvoice_issue_tenant_capability($1,$2,$3,$4) as capability";
const ISSUE_VERSIONED_CAPABILITY_SQL = "select public.eazinvoice_issue_tenant_capability_v1($1,$2,$3,$4,$5) as capability";
const OPERATION_PERMISSION = Object.freeze({
  "accounting-period:read": "accounting:read",
  "accounting-period:create": "accounting:write",
  "accounting-period:status": "accounting:write",
  "accounting-period:update": "accounting:write",
});

function required(value, label) {
  const normalized = String(value || "").trim();
  if (!normalized) throw new Error(`${label} is required.`);
  return normalized;
}

export function createPostgresCapabilityBroker({ pool } = {}) {
  if (!pool || typeof pool.query !== "function") throw new Error("A trusted PostgreSQL capability broker pool is required.");
  return Object.freeze({
    async issue({ actorUserId, businessId, role, expiresAt } = {}) {
      const userId = required(actorUserId, "Verified actor identity");
      const companyId = required(businessId, "Verified company identity");
      const requestedRole = required(role, "Authoritative membership role");
      if (!(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
        throw new Error("A bounded future capability expiry is required.");
      }
      const result = await pool.query(ISSUE_CAPABILITY_SQL, [userId, companyId, requestedRole, expiresAt]);
      const capability = String(result.rows?.[0]?.capability || "").trim();
      if (!capability) throw new Error("Capability broker returned no capability.");
      return capability;
    },
  });
}

const FORBIDDEN_AUTHORITY_FIELDS = new Set(["authorization", "actorUserId", "ownerUserId", "workspaceOwnerUserId", "permission", "role", "authorizedTransaction"]);

export function createVersionedCapabilityRequester({ authorizeCompany, pool } = {}) {
  if (typeof authorizeCompany !== "function") throw new Error("A trusted authorization resolver is required.");
  if (!pool || typeof pool.query !== "function") throw new Error("A trusted PostgreSQL capability broker pool is required.");
  return Object.freeze({
    async request(input = {}) {
      if (!input || typeof input !== "object" || [...FORBIDDEN_AUTHORITY_FIELDS].some((field) => Object.prototype.hasOwnProperty.call(input, field))) {
        throw new Error("Caller-supplied authorization claims are not accepted.");
      }
      const { sessionToken, businessId, operation, expiresAt } = input;
      const permission = OPERATION_PERMISSION[operation];
      if (!permission) throw new Error("Unsupported capability operation.");
      const authorization = await authorizeCompany({ sessionToken, businessId, permission });
      if (!authorization || typeof authorization !== "object" || authorization.businessId !== businessId || authorization.permission !== permission) {
        throw new Error("Resolver returned invalid operation authorization.");
      }
      const userId = required(authorization.actorUserId, "Verified actor identity");
      const companyId = required(authorization.businessId, "Verified company identity");
      const role = required(authorization.authority === "company-owner" ? "owner" : authorization.role, "Authoritative membership role");
      if (!(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date() || expiresAt > new Date(Date.now() + 10 * 60 * 1000)) {
        throw new Error("A bounded future capability expiry is required.");
      }
      const result = await pool.query(ISSUE_VERSIONED_CAPABILITY_SQL, [userId, companyId, role, operation, expiresAt]);
      const capability = String(result.rows?.[0]?.capability || "").trim();
      if (!capability) throw new Error("Versioned capability broker returned no capability.");
      return capability;
    },
  });
}

export { ISSUE_CAPABILITY_SQL, ISSUE_VERSIONED_CAPABILITY_SQL, OPERATION_PERMISSION };
