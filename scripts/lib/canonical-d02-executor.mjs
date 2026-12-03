import { Pool } from "pg";
import { readIsolatedPostgresTarget } from "./isolated-postgres-target.mjs";

const redact = (value) => String(value?.message || value || "").replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]");

export function createCanonicalD02Executor({ env = process.env, PoolImpl = Pool } = {}) {
  const target = readIsolatedPostgresTarget(env);
  const runtime = new PoolImpl({ host: target.host, port: target.port, database: target.database, user: target.runtimeUser, password: target.runtimePassword, max: 4 });
  const broker = new PoolImpl({ host: target.host, port: target.port, database: target.database, user: target.brokerUser, password: target.brokerPassword, max: 2 });
  const poolFor = (role) => role === "runtime" ? runtime : role === "broker" ? broker : (() => { throw new Error("Restricted D02 role required"); })();
  async function transaction(role, context, work) {
    const client = await poolFor(role).connect();
    try {
      await client.query("BEGIN");
      if (context?.userId !== undefined) await client.query("SELECT set_config($1,$2,true)", ["app.kyc_user_id", String(context.userId || "")]);
      if (context?.businessId !== undefined) await client.query("SELECT set_config($1,$2,true)", ["app.business_id", String(context.businessId || "")]);
      if (context?.capability !== undefined) await client.query("SELECT set_config($1,$2,true)", ["app.authz_capability", String(context.capability || "")]);
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original SQLSTATE */ }
      throw error;
    } finally { client.release(); }
  }
  return Object.freeze({ target: { host: target.host, port: target.port, database: target.database, clusterId: target.clusterId }, query(role, text, values = []) { return transaction(role, {}, (client) => client.query(text, values)); }, transaction, async close() { await runtime.end(); await broker.end(); }, redactError: redact });
}
