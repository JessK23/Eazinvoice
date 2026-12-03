import { Pool } from "pg";
import { instrumentPostgresClient } from "./postgres-write-footprint.js";
import { createPostgresSessionAdapter } from "./session-store.js";
import { REQUIRED_SCHEMA_MIGRATION, validateInjectedSchemaReadiness } from "./postgres-schema-readiness.js";
import { assertPoolContract } from "./postgres-dependency-contract.js";

let pool;
let sessionLifecyclePool;
let explicitPoolOverride = null;
export { REQUIRED_SCHEMA_MIGRATION } from "./postgres-schema-readiness.js";

export function getDatabaseUrl() {
  return process.env.DATABASE_URL || "";
}

export function hasPostgresConfig() {
  return Boolean(getDatabaseUrl());
}

export function createConfiguredSessionAdapter() {
  const connectionString = process.env.EAZINVOICE_SESSION_DATABASE_URL || "";
  if (!connectionString) throw new Error("EAZINVOICE_SESSION_DATABASE_URL is required for authoritative sessions.");
  if (!sessionLifecyclePool) {
    sessionLifecyclePool = new Pool({
      connectionString,
      max: 2,
      idleTimeoutMillis: Number(process.env.POSTGRES_IDLE_TIMEOUT_MS || 30000),
      connectionTimeoutMillis: Number(process.env.POSTGRES_CONNECTION_TIMEOUT_MS || 10000),
      statement_timeout: Number(process.env.POSTGRES_STATEMENT_TIMEOUT_MS || 15000),
      query_timeout: Number(process.env.POSTGRES_QUERY_TIMEOUT_MS || 20000),
      ssl: sslConfig(),
    });
  }
  return createPostgresSessionAdapter({ query: (text, values) => sessionLifecyclePool.query(text, values) });
}

export function maskDatabaseUrl(value = getDatabaseUrl()) {
  return String(value || "").replace(/postgres:\/\/([^:]+):([^@]+)@/, "postgres://$1:***@");
}

function boolEnv(name) {
  return ["1", "true", "yes", "on"].includes(String(process.env[name] || "").trim().toLowerCase());
}

function sslConfig() {
  if (!boolEnv("EAZINVOICE_POSTGRES_SSL_REQUIRED") && !boolEnv("POSTGRES_SSL")) return undefined;
  return {
    rejectUnauthorized: !["0", "false", "no", "off"].includes(String(process.env.POSTGRES_SSL_REJECT_UNAUTHORIZED || "true").trim().toLowerCase()),
  };
}

export function setExplicitPostgresPool(poolOverride) {
  assertPoolContract(poolOverride, "Explicit PostgreSQL pool");
  explicitPoolOverride = poolOverride;
  return explicitPoolOverride;
}

export function clearExplicitPostgresPool(poolOverride = null) {
  if (!poolOverride || explicitPoolOverride === poolOverride) explicitPoolOverride = null;
}

export function getPostgresPool() {
  if (explicitPoolOverride) return explicitPoolOverride;
  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is missing. Add it before using Postgres storage tools.");
  }
  if (!pool) {
    pool = new Pool({
      connectionString: databaseUrl,
      max: Number(process.env.POSTGRES_POOL_SIZE || 5),
      idleTimeoutMillis: Number(process.env.POSTGRES_IDLE_TIMEOUT_MS || 30000),
      connectionTimeoutMillis: Number(process.env.POSTGRES_CONNECTION_TIMEOUT_MS || 10000),
      statement_timeout: Number(process.env.POSTGRES_STATEMENT_TIMEOUT_MS || 15000),
      query_timeout: Number(process.env.POSTGRES_QUERY_TIMEOUT_MS || 20000),
      ssl: sslConfig(),
    });
    pool.on("error", (error) => {
      console.error("Postgres pool error:", String(error.message || error).replace(/postgres:\/\/([^:]+):([^@]+)@/gi, "postgres://$1:***@"));
    });
  }
  return pool;
}

export async function withPostgresClient(callback, options = {}) {
  const selectedPool = options.pool || getPostgresPool();
  if (!selectedPool || typeof selectedPool.connect !== "function") throw new Error("A valid PostgreSQL pool is required.");
  const client = await selectedPool.connect();
  let operationError = null;
  try {
    return await callback(client);
  } catch (error) {
    operationError = error;
    throw error;
  } finally {
    try {
      // node-postgres treats release(error) as a discard request. Keep the
      // error marker out of messages and preserve the original operation error.
      client.release(operationError || undefined);
    } catch (releaseError) {
      if (!operationError) throw releaseError;
      console.error("Postgres client release failed after operation error:", String(releaseError?.message || releaseError));
    }
  }
}

export async function withPostgresConnection(connectionString, callback) {
  if (!String(connectionString || "").trim()) throw new Error("A PostgreSQL connection string is required.");
  const poolForConnection = new Pool({ connectionString, max: 1, ssl: sslConfig() });
  try {
    const client = await poolForConnection.connect();
    try { return await callback(client); }
    finally { client.release(); }
  } finally {
    await poolForConnection.end();
  }
}

export async function withPostgresTransaction(callback, options = {}) {
  if (options.rlsBypass === true) {
    throw new Error("The application RLS bypass is not supported; provide an authorized capability or trusted service context.");
  }
  const guard = typeof options.writeCeilingGuardFactory === "function"
    ? options.writeCeilingGuardFactory(options.operation || "")
    : options.writeCeilingGuard;
  if (guard && (guard.testOnly !== true || guard.internalCaller !== "phase-3e16-api")) {
    throw new Error("Postgres API write-ceiling guard requires the trusted test-only caller.");
  }
  return withPostgresClient(async (client) => {
    let transactionStarted = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      if (options.businessId) {
        await client.query("select set_config('app.business_id', $1, true)", [String(options.businessId)]);
      }
      if (options.actorUserId) {
        await client.query("select set_config('app.actor_user_id', $1, true)", [String(options.actorUserId)]);
      }
      if (options.capability) {
        await client.query("select set_config('app.authz_capability', $1, true)", [String(options.capability)]);
      }
      let transactionClient = client;
      if (guard) {
        if (String(options.environment || process.env.NODE_ENV || "").trim().toLowerCase() === "production") {
          throw new Error("Postgres API write-ceiling guard is unavailable in production.");
        }
        if (!String(guard.databaseName || "").endsWith("_test") || guard.role !== "eazinvoice_test_runtime") {
          throw new Error("Postgres API write-ceiling guard requires the verified test database and runtime role.");
        }
        if (!guard.footprint || typeof guard.footprint.record !== "function" || typeof guard.footprint.assertCanMutate !== "function") {
          throw new Error("Postgres API write-ceiling guard requires a write-footprint collector.");
        }
        if (!Number.isInteger(Number(guard.maxTotalRows)) || Number(guard.maxTotalRows) < 0) {
          throw new Error("Postgres API write-ceiling guard requires a numeric ceiling.");
        }
        const identity = await client.query("select current_database() as database_name, current_user as user_name");
        if (identity.rows[0]?.database_name !== guard.databaseName || identity.rows[0]?.user_name !== guard.role) {
          throw new Error("Postgres API write-ceiling guard database identity mismatch.");
        }
        if (typeof guard.assertBaseline === "function") await guard.assertBaseline(client);
        const instrumented = instrumentPostgresClient(client, guard.footprint);
        transactionClient = new Proxy(instrumented, {
          get(target, property, receiver) {
            if (property !== "query") return Reflect.get(target, property, receiver);
            return async (...args) => {
              const sql = String(typeof args[0] === "string" ? args[0] : args[0]?.text || "").trim();
              if (/^(begin|commit|rollback)\b/i.test(sql)) {
                throw new Error("Transaction control is owned by the guarded API transaction manager.");
              }
              return target.query(...args);
            };
          },
        });
      }
      const result = await callback(transactionClient);
      guard?.footprint?.assertCanMutate?.();
      await client.query("COMMIT");
      return result;
    } catch (error) {
      if (transactionStarted) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Postgres transaction rollback failed after operation error:", String(rollbackError?.message || rollbackError));
        }
      }
      throw error;
    }
  }, { pool: options.pool });
}

export async function validatePostgresConnection(options = {}) {
  return withPostgresClient(async (client) => {
    const result = await client.query("select current_database() as database_name, current_user as user_name, now() as checked_at");
    return {
      reachable: true,
      database: result.rows[0]?.database_name || "",
      user: result.rows[0]?.user_name || "",
      checkedAt: result.rows[0]?.checked_at || new Date().toISOString(),
    };
  }, { pool: options.pool });
}

export async function getAppliedMigrationNames(options = {}) {
  return withPostgresClient(async (client) => {
    const result = await client.query("select migration_name from eazinvoice_migrations order by migration_name");
    return result.rows.map((row) => row.migration_name);
  }, { pool: options.pool });
}

export async function validatePostgresSchema(requiredMigration = REQUIRED_SCHEMA_MIGRATION, options = {}) {
  return withPostgresClient(
    (client) => validateInjectedSchemaReadiness(client, requiredMigration),
    { pool: options.pool },
  );
}

export async function closePostgresPool() {
  if (!pool) return;
  await pool.end();
  pool = null;
}
