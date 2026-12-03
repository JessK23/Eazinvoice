const DEPENDENCY_NAMES = Object.freeze([
  "globalState",
  "startupRead",
  "tenantRuntime",
  "tenantBroker",
  "schemaReadiness",
  "sessionLifecycle",
  "securityAudit",
  "provisioning",
  "kycAuthority",
  "kycWriter",
]);

function requireDependency(name, value) {
  if (value === undefined || value === null) throw new Error(`Missing PostgreSQL dependency: ${name}.`);
  return value;
}

export function assertPoolContract(pool, name = "PostgreSQL") {
  if (!pool || typeof pool.query !== "function" || typeof pool.connect !== "function") {
    throw new Error(`${name} dependency must provide query() and connect().`);
  }
  return pool;
}

export function assertConnectionIdentity(identity, expected = {}) {
  if (!identity || typeof identity !== "object") throw new Error("PostgreSQL connection identity is unavailable.");
  if (expected.database && identity.database_name !== expected.database) throw new Error("PostgreSQL database identity mismatch.");
  if (expected.role && identity.user_name !== expected.role) throw new Error("PostgreSQL role identity mismatch.");
  if (identity.is_superuser === true) throw new Error("PostgreSQL superuser connections are not permitted.");
  if (identity.bypass_rls === true) throw new Error("PostgreSQL BYPASSRLS connections are not permitted.");
  if (Array.isArray(expected.forbiddenMemberships) && expected.forbiddenMemberships.some((role) => (identity.memberships || []).includes(role))) {
    throw new Error("PostgreSQL connection has an unauthorized role membership.");
  }
  return identity;
}

// This is a composition-time contract only. It does not create pools, infer
// roles, or substitute one specialized connection for another.
export function createPostgresDependencySet(dependencies = {}) {
  const result = {};
  for (const name of DEPENDENCY_NAMES) {
    if (dependencies[name] !== undefined) result[name] = requireDependency(name, dependencies[name]);
  }
  const distinctPairs = [
    ["globalState", "startupRead"],
    ["startupRead", "tenantRuntime"],
    ["globalState", "tenantRuntime"],
    ["globalState", "tenantBroker"],
    ["sessionLifecycle", "securityAudit"],
    ["provisioning", "tenantRuntime"],
    ["kycAuthority", "tenantRuntime"],
    ["kycWriter", "tenantRuntime"],
  ];
  for (const [left, right] of distinctPairs) {
    if (result[left] !== undefined && result[left] === result[right]) {
      throw new Error(`PostgreSQL dependency pools must remain distinct: ${left}/${right}.`);
    }
  }
  return Object.freeze(result);
}

export function assertDependencySetHas(dependencies, name) {
  if (!dependencies || dependencies[name] === undefined) throw new Error(`Missing PostgreSQL dependency: ${name}.`);
  return dependencies[name];
}

export { DEPENDENCY_NAMES };
