import { runKyc4bRuntime } from "./lib/kyc-4b-runtime-runner.mjs";
import { createKyc4bPostgresProvisioner } from "./lib/kyc-4b-postgres-provisioner.mjs";
import { runKyc4bMigrations } from "./lib/kyc-4b-migration-runner.mjs";
import { provisionKyc4bCoreFixture } from "./lib/kyc-4b-core-fixture-provisioner.mjs";
import { persistKyc4bScenarios, executeKyc4bAuthenticatedCases } from "./lib/kyc-4b-scenario-runtime.mjs";
import { assertKyc4bPostgresOutcomes } from "./lib/kyc-4b-postgres-outcome-assertions.mjs";
import { assertKyc4bSchemaReady } from "./lib/kyc-4b-schema-readiness.mjs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const required = ["execFile", "createServerAsync", "authenticate", "cleanup", "createPostgresPool", "createQuery", "createSessionAdapter", "createCompanyDataPlane", "setupConnection", "buildScenarios"];

export function createKyc4bRuntimeEntrypoint(dependencies = {}) {
  for (const name of required) if (!dependencies[name]) throw new Error(`KYC-4B runtime entrypoint requires ${name}`);
  const provisioner = createKyc4bPostgresProvisioner({ execFile: dependencies.execFile, sleep: dependencies.sleep });
  const provision = (options) => provisioner({ ...options, runId: options?.runId || dependencies.runId || process.env.KYC_4B_RUN_ID, databaseName: options?.databaseName || dependencies.databaseName || process.env.KYC_4B_DATABASE_NAME, containerName: options?.containerName, ownershipLabel: options?.ownershipLabel, persistOwnershipIntent: options?.persistOwnershipIntent, requireDurableIntent: options?.requireDurableIntent });
  const migrate = ({ target }) => runKyc4bMigrations({ execFile: dependencies.execFile, connectionString: dependencies.setupConnection(target) });
  const fixture = async ({ target }) => {
    const query = await dependencies.createQuery(target);
    await assertKyc4bSchemaReady({ query });
    const core = await provisionKyc4bCoreFixture({ query, runId: target.runId });
    const scenarios = dependencies.buildScenarios({ core, session: dependencies.fixtureSession });
    await persistKyc4bScenarios({ query, scenarios });
    return { core, scenarios, query };
  };
  const startServer = async ({ target, fixture: state }) => {
    if (typeof dependencies.createGlobalStatePool !== "function" || typeof dependencies.createGlobalStateService !== "function") {
      throw new Error("KYC-4B acceptance requires explicit global-state service dependencies");
    }
    const postgresPool = await dependencies.createPostgresPool(target);
    const globalStatePool = await dependencies.createGlobalStatePool(target);
    const sessionAdapter = await dependencies.createSessionAdapter(target, postgresPool);
    const companyDataPlane = await dependencies.createCompanyDataPlane({ target, pool: postgresPool, core: state.core });
    const globalStateService = await dependencies.createGlobalStateService({ target, pool: globalStatePool });
    if (!postgresPool || !globalStatePool || !globalStateService || !companyDataPlane || !sessionAdapter) throw new Error("Target-scoped PostgreSQL/global-state/company-data/session dependencies were not created");
    const server = await dependencies.startServer({ createServerAsync: dependencies.createServerAsync, target, core: state.core, postgresPool, globalStatePool, globalStateService, companyDataPlane, sessionAdapter, runId: target.runId });
    return { ...server, globalStatePool };
  };
  const authenticate = ({ server, fixture: state }) => dependencies.authenticate({ server, fixture: state });
  const executeCases = ({ request, fixture: state }) => executeKyc4bAuthenticatedCases({ request, scenarios: state.scenarios });
  const assertPostgres = ({ fixture: state, httpResults }) => assertKyc4bPostgresOutcomes({ query: state.query, scenarios: state.scenarios, httpResults });
  return Object.freeze({
    async run() { return runKyc4bRuntime({ provision, migrate, fixture, startServer, authenticate, executeCases, assertPostgres, cleanup: dependencies.cleanup }); },
    handlers: Object.freeze({ provision, migrate, fixture, startServer, authenticate, executeCases, assertPostgres, cleanup: dependencies.cleanup }),
  });
}

export async function runKyc4bRuntimeFromBootstrap({ bootstrapPath = process.env.KYC_4B_RUNTIME_BOOTSTRAP } = {}) {
  if (!bootstrapPath) throw new Error("KYC-4B execution requires an explicit KYC_4B_RUNTIME_BOOTSTRAP module");
  const resolved = path.resolve(bootstrapPath);
  const bootstrap = await import(pathToFileURL(resolved).href);
  if (typeof bootstrap.createDependencies !== "function") throw new Error("KYC-4B bootstrap must export createDependencies()");
  return createKyc4bRuntimeEntrypoint(await bootstrap.createDependencies()).run();
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  runKyc4bRuntimeFromBootstrap()
    .then((result) => { process.stdout.write(`${JSON.stringify(result)}\n`); })
    .catch((error) => { process.stderr.write(`KYC-4B runtime failed: ${error.message || error}\n`); process.exitCode = 1; });
}
