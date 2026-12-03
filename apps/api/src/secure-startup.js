import pg from "pg";
import { createGlobalStateService } from "./global-state-service.js";
import { createPostgresDependencySet } from "./postgres-dependency-contract.js";
import { resolveDatabaseEnvironment, validateDatabaseConnectionConfig, validateDatabaseIdentity } from "./postgres-connection-contract.js";

function requireConnection(name, env = process.env) {
  const value = String(env[name] || "").trim();

  if (!value) {
    throw new Error(`${name} is required for secure PostgreSQL startup.`);
  }

  let url;
  try { url = new URL(value); } catch { throw new Error(`${name} must be a valid PostgreSQL connection URL.`); }

  if (decodeURIComponent(url.username) === "postgres") {
    throw new Error(`${name} cannot use the postgres superuser.`);
  }

  return { value, url };
}

function buildPoolConfigurations({ env = process.env } = {}) {
  const environment = resolveDatabaseEnvironment(env);
  const requiredTls = environment === "render-production" || environment === "render-staging";
  const expectedHost = String(env.EAZINVOICE_POSTGRES_EXPECTED_HOST || "").trim();
  const expectedPort = String(env.EAZINVOICE_POSTGRES_EXPECTED_PORT || "").trim();
  const expectedDatabase = String(env.EAZINVOICE_POSTGRES_EXPECTED_DATABASE || "").trim();
  if (!expectedHost || !expectedPort || !expectedDatabase) throw new Error("Explicit PostgreSQL endpoint and database identity are required.");
  if (requiredTls && !["1", "true", "yes", "on"].includes(String(env.EAZINVOICE_POSTGRES_SSL_REQUIRED || "").trim().toLowerCase())) {
    throw new Error("Render production PostgreSQL startup requires explicit TLS configuration.");
  }
  const configs = [
    ["EAZINVOICE_STARTUP_READ_DATABASE_URL", "eazinvoice_startup_read"],
    ["EAZINVOICE_TENANT_RUNTIME_DATABASE_URL", "eazinvoice_tenant_runtime"],
    ["EAZINVOICE_GLOBAL_STATE_DATABASE_URL", "eazinvoice_global_state_service"],
  ].map(([name, expectedRole]) => {
    const connection = requireConnection(name, env);
  const tlsMode = String(env.EAZINVOICE_POSTGRES_SSL_MODE || "").trim().toLowerCase();
  const ca = String(env.EAZINVOICE_POSTGRES_CA || "").trim();
    const config = validateDatabaseConnectionConfig({ name, value: connection.value, environment, expectedHost, expectedPort, expectedDatabase, requireTls: requiredTls, tlsMode, ca });
    if (config.role !== expectedRole) throw new Error(`${name} uses an unexpected PostgreSQL role.`);
    return { name, expectedRole, connectionString: config.canonicalConnectionString, config, ca, requiredTls };
  });
  return Object.freeze(configs);
}

async function createVerifiedPool(poolConfig, { PoolImpl = pg.Pool } = {}) {
  const { name, expectedRole, connectionString, config, ca, requiredTls } = poolConfig;

  const pool = new PoolImpl({
    connectionString,
    max: 2,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
    ...(requiredTls ? { ssl: { rejectUnauthorized: true, ca, servername: config.host } } : {}),
  });

  try {
    const result = await pool.query(`
      SELECT
        session_user AS session_user,
        current_user AS role_name,
        current_user AS current_user,
        current_database() AS database_name,
        current_setting('server_version_num')::integer / 10000 AS server_major,
        r.rolsuper AS is_superuser,
        r.rolbypassrls AS bypass_rls,
        r.rolcanlogin AS can_login,
        r.rolinherit AS can_inherit,
        r.rolreplication AS is_replication,
        r.rolcreatedb AS can_create_db,
        r.rolcreaterole AS can_create_role,
        COALESCE((SELECT json_agg(parent.rolname ORDER BY parent.rolname)
          FROM pg_auth_members membership
          JOIN pg_roles parent ON parent.oid = membership.roleid
          WHERE membership.member = r.oid), '[]'::json) AS memberships
      FROM pg_roles r
      WHERE r.rolname = current_user
    `);

    const identity = result.rows[0];

    if (
      !identity ||
      identity.role_name !== expectedRole ||
      identity.is_superuser ||
      identity.bypass_rls ||
      identity.can_login !== true ||
      identity.can_inherit !== false ||
      identity.is_replication !== false ||
      identity.can_create_db !== false ||
      identity.can_create_role !== false ||
      !Array.isArray(identity.memberships) ||
      identity.memberships.length > 0
    ) {
      throw new Error(
        `${name} does not use the required restricted PostgreSQL role.`
      );
    }

    validateDatabaseIdentity(identity, expectedRole, { database: config.database, majorVersion: 17 });

    return pool;
  } catch (error) {
    await pool.end();
    throw error;
  }
}

export async function createSecureStartupDependencies({ env = process.env, PoolImpl = pg.Pool } = {}) {
  if (String(env.DATABASE_URL || "").trim()) {
    throw new Error(
      "Ambient DATABASE_URL is forbidden during secure startup."
    );
  }

  const pools = [];

  try {
    const poolConfigurations = buildPoolConfigurations({ env });
    const startupReadPool = await createVerifiedPool(poolConfigurations[0], { PoolImpl });
    pools.push(startupReadPool);
    const tenantRuntimePool = await createVerifiedPool(poolConfigurations[1], { PoolImpl });
    pools.push(tenantRuntimePool);
    const globalStatePool = await createVerifiedPool(poolConfigurations[2], { PoolImpl });
    pools.push(globalStatePool);
    createPostgresDependencySet({ globalState: globalStatePool, startupRead: startupReadPool, tenantRuntime: tenantRuntimePool });
    const globalStateService = createGlobalStateService({
      pool: globalStatePool,
      authorization: "eazinvoice-global-state-service",
      role: "eazinvoice_global_state_service",
    });

    return {
      startupReadPool,
      tenantRuntimePool,
      globalStateService,
      async close() {
        await Promise.all(pools.map((pool) => pool.end()));
      },
    };
  } catch (error) {
    await Promise.all(pools.map((pool) => pool.end().catch(() => {})));
    throw error;
  }
}
