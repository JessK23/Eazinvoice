const REQUIRED_ROLES = Object.freeze({
  startupRead: "eazinvoice_startup_read",
  tenantRuntime: "eazinvoice_tenant_runtime",
  globalState: "eazinvoice_global_state_service",
});

function fail(message) {
  throw new Error(`Development PostgreSQL preflight failed: ${message}`);
}

function requireExact(actual, expected, label) {
  if (actual !== expected) fail(`${label} mismatch.`);
}

function requireBoolean(value, label) {
  if (typeof value !== "boolean") fail(`${label} must be an explicit boolean.`);
  return value;
}

function requireObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${label} is missing or invalid.`);
  return value;
}

export function validateDevelopmentDatabaseIdentity(snapshot = {}, expected = {}) {
  requireObject(snapshot, "database identity");
  requireObject(expected, "expected database identity");
  for (const key of ["host", "port", "database", "owner"]) if (expected[key] === undefined || expected[key] === null || expected[key] === "") fail(`expected ${key} is missing.`);
  requireExact(snapshot.host, expected.host, "host");
  requireExact(Number(snapshot.port), Number(expected.port), "port");
  requireExact(snapshot.database, expected.database, "database");
  requireExact(snapshot.owner, expected.owner, "database owner");
  if (!snapshot.serverVersion || !expected.serverVersion || snapshot.serverVersion !== expected.serverVersion) fail("PostgreSQL version mismatch.");
  if (!Array.isArray(expected.approvedDatabases) || !expected.approvedDatabases.includes(snapshot.database)) fail("database is not in the independently approved allowlist.");
  return true;
}

export function validateDevelopmentRoleIdentity(roleSnapshot = {}, roleName) {
  requireObject(roleSnapshot, `${roleName} role identity`);
  const expectedRole = REQUIRED_ROLES[roleName] || roleName;
  requireExact(roleSnapshot.role, expectedRole, `${roleName} role`);
  for (const key of ["login", "inherit", "replication", "superuser", "bypassRls", "createdb", "createrole"]) requireBoolean(roleSnapshot[key], `${roleName}.${key}`);
  requireExact(roleSnapshot.login, true, `${roleName}.login`);
  for (const key of ["inherit", "replication", "superuser", "bypassRls", "createdb", "createrole"]) requireExact(roleSnapshot[key], false, `${roleName}.${key}`);
  if (!Array.isArray(roleSnapshot.memberships)) fail(`${roleName}.memberships must be an explicit array.`);
  if (roleSnapshot.memberships.length > 0) fail(`${roleName} has unexpected memberships.`);
  return true;
}

export function validateDevelopmentMigrationLedger(ledger = [], requiredMigration) {
  if (!Array.isArray(ledger) || !ledger.includes(requiredMigration)) fail("required migration is absent.");
  return true;
}

export function validateDevelopmentPrivileges(privileges = {}, expected = {}) {
  requireObject(privileges, "privilege evidence");
  for (const section of ["direct", "public", "effective"]) requireObject(privileges[section], `${section} privilege evidence`);
  for (const [key, value] of Object.entries(privileges.public)) if (typeof value !== "boolean") fail(`public privilege ${key} is unknown.`);
  if (Object.values(privileges.public).some(Boolean)) fail("unexpected PUBLIC privilege detected.");
  for (const [key, value] of Object.entries(privileges.effective)) if (typeof value !== "boolean") fail(`effective privilege ${key} is unknown.`);
  for (const key of expected.required || []) if (privileges.effective[key] !== true) fail(`required effective privilege is absent: ${key}.`);
  for (const key of ["tenantTables", "globalStateTables", "sequences", "functionExecute"]) if (privileges.effective[key] === true) fail(`prohibited effective privilege detected: ${key}.`);
  return true;
}

export function validateDevelopmentPreflight(snapshot = {}) {
  validateDevelopmentDatabaseIdentity(snapshot.databaseIdentity, snapshot.expectedDatabase);
  for (const roleName of Object.keys(REQUIRED_ROLES)) validateDevelopmentRoleIdentity(snapshot.roles?.[roleName], roleName);
  validateDevelopmentMigrationLedger(snapshot.migrationLedger, snapshot.requiredMigration);
  validateDevelopmentPrivileges(snapshot.startupReadPrivileges, { required: ["connect", "schemaUsage", "migrationLedgerSelect"] });
  return Object.freeze({ ok: true, database: snapshot.expectedDatabase.database, requiredMigration: snapshot.requiredMigration });
}

export { REQUIRED_ROLES };
