import pg from "pg";

function required(value, label) {
  const text = String(value ?? "").trim();
  if (!text) throw new Error(`${label} is required.`);
  return text;
}

function targetConnection(target, credentials) {
  if (!target?.owned) throw new Error("Stage 1E database target must be owned by this run.");
  const host = target.host || "127.0.0.1";
  const port = Number(target.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Stage 1E target port is invalid.");
  return `postgres://${encodeURIComponent(required(credentials.user, "Database role"))}:${encodeURIComponent(required(credentials.password, "Database password"))}@${host}:${port}/${encodeURIComponent(required(target.database, "Database name"))}`;
}

export function createRoleSessionFactory({ target, role, password, businessId, actorUserId, Pool = pg.Pool } = {}) {
  const roleName = required(role, "Role");
  const connectionString = targetConnection(target, { user: roleName, password });
  return async () => {
    const pool = new Pool({ connectionString, ssl: false, max: 1 });
    let closed = false;
    const query = async (text, values = []) => {
      if (closed) throw new Error(`Stage 1E ${roleName} session is closed.`);
      const client = await pool.connect();
      try {
        await client.query("begin");
        if (businessId) await client.query("select set_config('app.business_id', $1, true)", [businessId]);
        if (actorUserId) await client.query("select set_config('app.actor_user_id', $1, true)", [actorUserId]);
        const result = await client.query(text, values);
        await client.query("commit");
        return result;
      } catch (error) {
        try { await client.query("rollback"); } catch {}
        throw error;
      } finally { client.release(); }
    };
    query.close = async () => { if (!closed) { closed = true; await pool.end(); } };
    query.role = roleName;
    return query;
  };
}

export function createStage1eAccountingDependencies({ target, targetResolver, Pool = pg.Pool } = {}) {
  if (!target && typeof targetResolver !== "function") throw new Error("Stage 1E requires an explicit target resolver.");
  const resolve = (candidate) => candidate || (typeof targetResolver === "function" ? targetResolver() : target);
  const setup = (candidate) => { const current = resolve(candidate); return createRoleSessionFactory({ target: current, role: current.setupUser, password: current.setupPassword, Pool }); };
  const tenant = (candidate) => { const current = resolve(candidate); return createRoleSessionFactory({ target: current, role: current.runtimeUser, password: current.runtimePassword, Pool }); };
  const global = (candidate) => { const current = resolve(candidate); return createRoleSessionFactory({ target: current, role: current.globalStateUser, password: current.globalStatePassword, Pool }); };
  const createRoleQuery = async (roleName) => { const current = resolve(); return roleName === current.runtimeUser ? tenant(current)() : roleName === current.globalStateUser ? global(current)() : setup(current)(); };
  return Object.freeze({
    createQuery: async (candidate) => setup(candidate)(),
    createRoleQuery,
    createScopedQuery: async (businessId, actorUserId) => { const current = resolve(); return createRoleSessionFactory({ target: current, role: current.runtimeUser, password: current.runtimePassword, businessId, actorUserId, Pool })(); },
    assertionQuery: async (candidate) => setup(candidate)(),
    verifyAccountingRoles: async () => {
      const current = resolve(); const query = await setup(current)();
      const checks = [];
      for (const role of [current.runtimeUser, current.globalStateUser, current.setupUser]) {
        const result = await query("select rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole from pg_roles where rolname=$1", [role]);
        const row = result.rows?.[0];
        checks.push({ name: `role:${role}`, expected: "present and least privilege", actual: row || null, status: row && row.rolsuper === false && row.rolbypassrls === false && row.rolcreatedb === false && row.rolcreaterole === false ? "PASS" : "FAIL" });
      }
      if (checks.some((check) => check.status === "FAIL")) throw new Error("Stage 1E effective role verification failed.");
      await query.close?.(); return { verified: true, checks };
    },
    probeAccountingRoles: async () => {
      const { probeStage1eRolePermissions } = await import("./stage-1e-accounting-verification.mjs");
      const current = resolve(); return probeStage1eRolePermissions({ createRoleQuery, tenantRole: current.runtimeUser, globalRole: current.globalStateUser });
    },
    requestAccounting: async () => { throw new Error("Stage 1E HTTP transport must be supplied by the application bootstrap."); },
    requestConcurrency: async () => { throw new Error("Stage 1E concurrency transport must be supplied by the application bootstrap."); },
  });
}
