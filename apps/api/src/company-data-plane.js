import { withPostgresTransaction } from "./postgres.js";

function requireCompanyContext(context = {}) {
  const businessId = String(context.businessId || context.companyId || "").trim();
  const userId = String(context.userId || context.actorUserId || "").trim();
  if (!businessId) throw new Error("Company data operations require an explicit company context.");
  if (!userId) throw new Error("Company data operations require an authenticated actor.");
  if (!String(context.permission || "").trim()) throw new Error("An explicit permission is required.");
  return { businessId, userId, permission: String(context.permission || "").trim() };
}

function requireStructuredAuthorization(authorization, scoped) {
  if (authorization === false || authorization === null || authorization === undefined) {
    throw new Error("Company authorization denied.");
  }
  if (authorization === true || typeof authorization !== "object") {
    throw new Error("Structured company authorization is required.");
  }
  if (authorization.businessId !== scoped.businessId || authorization.actorUserId !== scoped.userId || !authorization.authority || authorization.permission !== scoped.permission) {
    throw new Error("Malformed company authorization context.");
  }
  return Object.freeze({ ...authorization });
}

export function createCompanyDataPlane({ pool, authorize } = {}) {
  if (!pool || typeof pool.connect !== "function") throw new Error("Company data plane requires an explicit restricted PostgreSQL pool.");
  if (typeof authorize !== "function") throw new Error("Company data plane requires an authorization resolver.");
  return Object.freeze({
    async transaction(context, operation) {
      const scoped = requireCompanyContext(context);
      if (typeof operation !== "function") throw new Error("Company data operation must be a function.");
      const authorization = requireStructuredAuthorization(await authorize(scoped), scoped);
      return withPostgresTransaction(
        (client) => operation(client, { ...scoped, authorization }),
        { pool, businessId: scoped.businessId, actorUserId: scoped.userId },
      );
    },
    context(context) {
      return requireCompanyContext(context);
    },
    pool,
  });
}
