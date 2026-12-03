import pg from "pg";
import { createServerAsync } from "../apps/api/src/server.js";
import { createGlobalStateService } from "../apps/api/src/global-state-service.js";
import { createCompanyDataPlane } from "../apps/api/src/company-data-plane.js";
import { createPostgresSessionAdapter } from "../apps/api/src/session-store.js";
import { createKycE2eSessionProvisioner } from "./lib/kyc-e2e-session-binding.mjs";
import { buildKyc4bScenarioFixtures, startKyc4bApplication } from "./lib/kyc-4b-application-stage.mjs";
import { createKyc4bOwnedCleanup } from "./lib/kyc-4b-postgres-provisioner.mjs";

function connection(target, user, password) {
  if (!target?.owned || !target.port || !target.database) throw new Error("Bootstrap requires an owned provisioned target");
  return `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@127.0.0.1:${target.port}/${encodeURIComponent(target.database)}`;
}

function createManagedPool({ connectionString, stage, onError } = {}) {
  const pool = new pg.Pool({ connectionString, ssl: false });
  let closed = false;
  let poolError = null;
  pool.on("error", (error) => {
    if (closed) return;
    poolError = error;
    onError?.({ stage, code: error.code || null, message: error.message || String(error) });
  });
  const close = async () => {
    if (closed) return;
    closed = true;
    await pool.end();
  };
  return {
    pool,
    query: async (text, values) => {
      if (poolError) throw Object.assign(new Error(`[${stage}] PostgreSQL pool failed: ${poolError.message || poolError}`), { stage, cause: poolError });
      const result = await pool.query(text, values);
      if (poolError) throw Object.assign(new Error(`[${stage}] PostgreSQL pool failed: ${poolError.message || poolError}`), { stage, cause: poolError });
      return result;
    },
    close,
  };
}

export async function withKyc4bAcceptanceEnvironment(work) {
  const names = ["DATABASE_URL", "EAZINVOICE_SESSION_DATABASE_URL", "EAZINVOICE_PROVISIONING_DATABASE_URL", "EAZINVOICE_E2E_BOOTSTRAP_DATABASE_URL"];
  const previous = new Map(names.map((name) => [name, process.env[name]]));
  try {
    for (const name of names) delete process.env[name];
    return await work();
  } finally {
    for (const name of names) {
      if (previous.get(name) === undefined) delete process.env[name];
      else process.env[name] = previous.get(name);
    }
  }
}

export function createKyc4bCleanup({ execFile } = {}) {
  return createKyc4bOwnedCleanup({ execFile });
}

export async function createDependencies() {
  const execFile = async (...args) => { const { execFile: run } = await import("node:child_process"); return new Promise((resolve, reject) => run(...args, (error, stdout, stderr) => error ? reject(error) : resolve({ stdout, stderr }))); };
  const poolErrors = [];
  const onPoolError = (diagnostic) => { poolErrors.push({ ...diagnostic, credentialRedacted: true }); };
  const dependencies = {
    execFile,
    createQuery: async (target) => {
      const managed = createManagedPool({ connectionString: connection(target, target.setupUser, target.setupPassword), stage: "fixture", onError: onPoolError });
      const query = managed.query;
      query.close = managed.close;
      query.poolDiagnostics = poolErrors;
      return query;
    },
    createPostgresPool: async (target) => {
      const managed = createManagedPool({ connectionString: connection(target, target.runtimeUser, target.runtimePassword), stage: "application", onError: onPoolError });
      managed.pool.close = managed.close;
      managed.pool.poolDiagnostics = poolErrors;
      return managed.pool;
    },
    createGlobalStatePool: async (target) => {
      const managed = createManagedPool({ connectionString: connection(target, target.globalStateUser || target.setupUser, target.globalStatePassword || target.setupPassword), stage: "global-state", onError: onPoolError });
      managed.pool.close = managed.close;
      managed.pool.poolDiagnostics = poolErrors;
      return managed.pool;
    },
    createGlobalStateService: ({ target, pool }) => createGlobalStateService({ pool, role: target?.globalStateUser, authorization: "eazinvoice-global-state-service" }),
    createSessionAdapter: async (_target, pool) => createPostgresSessionAdapter({ query: (text, values) => pool.query(text, values) }),
    createCompanyDataPlane: ({ pool, core }) => createCompanyDataPlane({ pool, authorize: async ({ businessId }) => Boolean(core?.businessId && [core.businessId, core.otherBusinessId].includes(businessId)) }),
    createServerAsync,
    setupConnection: (target) => connection(target, target.setupUser, target.setupPassword),
    buildScenarios: ({ core, session }) => buildKyc4bScenarioFixtures({ core, runId: core.runId, session }),
    fixtureSession: { token: "fixture-bootstrap-token" },
    startServer: async ({ createServerAsync: factory, ...options }) => ({ ...(await withKyc4bAcceptanceEnvironment(() => startKyc4bApplication({ createServerAsync: factory, ...options }))), core: options.core, postgresPool: options.postgresPool, globalStatePool: options.globalStatePool }),
    authenticate: async ({ server, fixture }) => {
      const port = await new Promise((resolve, reject) => { const listener = server.server.listen(0, "127.0.0.1", () => resolve(listener.address().port)); listener.on("error", reject); });
      const secret = process.env.EAZINVOICE_E2E_AUTH_SECRET;
      if (!secret || secret.length < 16) throw new Error("KYC-4B bootstrap requires EAZINVOICE_E2E_AUTH_SECRET");
      const request = async (url, options = {}) => { const response = await fetch(`http://127.0.0.1:${port}${url}`, options); const payload = await response.json().catch(() => null); return { status: response.status, payload }; };
      const provision = createKycE2eSessionProvisioner({ request, secret });
      const session = await provision({ userId: fixture.core.userId, businessId: fixture.core.businessId, otherBusinessId: fixture.core.otherBusinessId });
      for (const scenario of Object.values(fixture.scenarios)) scenario.headers.authorization = `Bearer ${session.token}`;
      return session;
    },
    cleanup: async (state) => {
      const shutdownErrors = [];
      if (state.server?.server?.close) {
        try { await new Promise((resolve, reject) => state.server.server.close((error) => error ? reject(error) : resolve())); } catch (error) { shutdownErrors.push({ stage: "application-shutdown", message: error.message || String(error) }); }
      }
      if (state.server?.postgresPool?.close) {
        try { await state.server.postgresPool.close(); } catch (error) { shutdownErrors.push({ stage: "application-pool-shutdown", message: error.message || String(error) }); }
      }
      if (state.server?.globalStatePool?.close) {
        try { await state.server.globalStatePool.close(); } catch (error) { shutdownErrors.push({ stage: "global-state-pool-shutdown", message: error.message || String(error) }); }
      }
      if (state.fixture?.query?.close) {
        try { await state.fixture.query.close(); } catch (error) { shutdownErrors.push({ stage: "fixture-pool-shutdown", message: error.message || String(error) }); }
      }
      const target = state.target || (() => {
        const resource = state.resources?.find((entry) => entry.type === "container");
        return resource ? { container: resource.id, runId: resource.runId } : null;
      })();
      if (!target?.container || !target?.runId) {
        if (!state.resources?.length) return { removedResources: [], remainingResources: [], verified: true, noResourcesCreated: true };
        throw new Error("KYC-4B cleanup requires the owned target");
      }
      if (shutdownErrors.length) throw new Error(`PostgreSQL/application shutdown failed: ${shutdownErrors.map((entry) => `${entry.stage}: ${entry.message}`).join("; ")}`);
      const result = await createKyc4bCleanup({ execFile })(target);
      const diagnostics = poolErrors.map(({ stage, code, message }) => ({ stage, code, message }));
      if (diagnostics.length) throw new Error(`PostgreSQL pool failure recorded: ${diagnostics.map((entry) => `${entry.stage}: ${entry.message}`).join("; ")}`);
      return { ...result, remainingResources: [], poolDiagnostics: diagnostics, verified: true };
    },
  };
  return dependencies;
}
