import { Pool } from "pg";

const PRODUCTION_NAMES = new Set(["production", "eazinvoice", "eazinvoice_prod"]);

export function redactSensitive(value) {
  return String(value ?? "")
    .replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, "postgresql://[redacted]")
    .replace(/(password|token|secret|capability|authorization)\s*[=:]\s*[^\s,;]+/gi, "$1=[redacted]");
}

export function createDisposableSecurityConfig(input = {}) {
  const broker = input.broker || {};
  const runtime = input.runtime || {};
  const database = input.database || {};
  for (const [label, value] of [["database.url", database.url], ["broker.url", broker.url], ["runtime.url", runtime.url]]) {
    if (!String(value || "").trim()) throw new Error(`Missing disposable ${label}.`);
  }
  if (broker.role !== "eazinvoice_tenant_broker") throw new Error("Unexpected broker role.");
  if (runtime.role !== "eazinvoice_tenant_runtime") throw new Error("Unexpected runtime role.");
  if (database.name !== runtime.databaseName || database.name !== broker.databaseName) throw new Error("Disposable database identity mismatch.");
  if (PRODUCTION_NAMES.has(String(database.name).toLowerCase()) || !database.disposable) throw new Error("Database is not positively identified as disposable.");
  return Object.freeze({ database: { ...database }, broker: { ...broker }, runtime: { ...runtime } });
}

export function createSecurityPool(config, role, options = {}) {
  const entry = config?.[role];
  if (!entry?.url || !entry?.role) throw new Error(`Missing explicit ${role} pool configuration.`);
  if (entry.role === "postgres" || entry.role === "eazinvoice") throw new Error("Refusing unsafe runtime role.");
  return new Pool({ connectionString: entry.url, max: options.max ?? 2, connectionTimeoutMillis: options.connectionTimeoutMillis ?? 5000, statement_timeout: options.statementTimeoutMillis ?? 10000, query_timeout: options.queryTimeoutMillis ?? 10000 });
}

export async function verifyPoolIdentity(pool, expected) {
  const client = await pool.connect();
  try {
    const result = await client.query("select current_database() as database_name, current_user as user_name");
    const row = result.rows[0] || {};
    if (row.database_name !== expected.databaseName || row.user_name !== expected.role) throw new Error("Disposable pool identity mismatch.");
    return row;
  } finally { client.release(); }
}

export async function issueCapability(brokerPool, userId, businessId, role, expiresAt) {
  const result = await brokerPool.query("select public.eazinvoice_issue_tenant_capability($1,$2,$3,$4) as capability", [userId, businessId, role, expiresAt]);
  const capability = result.rows[0]?.capability;
  if (!capability) throw new Error("Broker capability issuance returned no value.");
  return capability;
}

export async function withRuntimeTransaction(runtimePool, capability, callback) {
  const client = await runtimePool.connect();
  try {
    await client.query("begin");
    await client.query("select set_config('app.authz_capability', $1, true)", [capability]);
    const result = await callback(client);
    await client.query("commit");
    return result;
  } catch (error) {
    try { await client.query("rollback"); } catch { /* preserve original failure */ }
    const safe = new Error(redactSensitive(error?.message || error));
    if (error?.code) safe.code = error.code;
    throw safe;
  } finally { client.release(); }
}

export function createBarrier(count, timeoutMs = 5000) {
  let arrived = 0; let release;
  const gate = new Promise((resolve) => { release = resolve; });
  return async () => {
    arrived += 1;
    if (arrived >= count) release();
    await Promise.race([gate, new Promise((_, reject) => setTimeout(() => reject(new Error("Concurrency barrier timeout.")), timeoutMs))]);
  };
}

export async function closeSecurityPools(...pools) {
  await Promise.all(pools.filter(Boolean).map((pool) => pool.end()));
}

export async function assertSqlState(operation, expected, fn) {
  try { await fn(); throw new Error(`${operation}: expected SQLSTATE ${expected}`); }
  catch (error) {
    if (error.message === `${operation}: expected SQLSTATE ${expected}`) throw error;
    if (error.code !== expected) throw new Error(`${operation}: expected ${expected}, received ${error.code || "unknown"}`);
    return error.code;
  }
}
