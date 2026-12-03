import { createKyc4bRuntimeEntrypoint } from "./kyc-4b-runtime-entrypoint.mjs";
import { runStage1eAccounting } from "./stage-1e-accounting-runner.mjs";
import { assertStage1ePostgres, createStage1eAccountingFixtures, executeStage1eAccountingHttp, runStage1eConcurrencyRollback } from "./stage-1e-accounting-handlers.mjs";
import { assertStage1eCommittedAccounting, assertStage1eCrossCompanyIsolation, createTwoCompanyAccountingFixtures, probeStage1eRolePermissions, validateStage1eFixtureContract, verifyStage1ePostgresRoles } from "./stage-1e-accounting-verification.mjs";
import { STAGE_1E_ROUTE_COVERAGE } from "./stage-1e-accounting-contract.mjs";

export function createStage1eBindings(dependencies = {}) {
  for (const name of ["createQuery", "assertionQuery", "cleanupAccounting"]) if (typeof dependencies[name] !== "function") throw new Error(`Stage 1E requires accounting dependency ${name}`);
  const kyc = createKyc4bRuntimeEntrypoint(dependencies);
  const kycHandlers = kyc.handlers;
  return Object.freeze({
    preflight: async ({ plan }) => ({ plan, sharedRlsArchitecture: true, physicalDatabasePerCompany: false, routeCoverage: STAGE_1E_ROUTE_COVERAGE.map(([method, path, caseId]) => ({ method, path, caseId })) }),
    provision: kycHandlers.provision,
    roles: async ({ state }) => {
      const evidence = { target: state.target, ...(await (dependencies.verifyAccountingRoles ? dependencies.verifyAccountingRoles(state.target) : verifyStage1ePostgresRoles({ query: await dependencies.createQuery(state.target), roles: [{ name: state.target.runtimeUser }, { name: state.target.globalStateUser }] }))), ...(dependencies.probeAccountingRoles ? await dependencies.probeAccountingRoles(state.target) : {}) };
      if (evidence.verified !== true) throw new Error("Stage 1E role/RLS probes did not provide verified evidence.");
      return evidence;
    },
    migrate: kycHandlers.migrate,
    fixture: async ({ target }) => {
      const kycFixture = await kycHandlers.fixture({ target });
      const query = await dependencies.createQuery(target);
      const accountingFixture = dependencies.createAccountingFixtures
        ? await dependencies.createAccountingFixtures({ target, query, core: kycFixture.core })
        : await createTwoCompanyAccountingFixtures({ target, query, runId: kycFixture.core.runId, core: kycFixture.core });
      const fixture = { ...kycFixture, ...accountingFixture, businessId: accountingFixture.companyA?.businessId || kycFixture.core.businessId, otherBusinessId: accountingFixture.companyB?.businessId || kycFixture.core.otherBusinessId, userId: kycFixture.core.userId };
      validateStage1eFixtureContract(fixture);
      fixture.query = query;
      return fixture;
    },
    startServer: kycHandlers.startServer,
    httpAccounting: async ({ fixture, server, cases }) => executeStage1eAccountingHttp({ request: dependencies.requestAccounting || server?.request, fixture, token: dependencies.accountingToken, cases }),
    postgresAssertions: async ({ fixture, httpAccounting }) => ({ ...(await assertStage1ePostgres({ query: await dependencies.assertionQuery(fixture), fixture, httpResults: httpAccounting })), ...(await assertStage1eCommittedAccounting({ query: await dependencies.assertionQuery(fixture), fixture, httpResults: httpAccounting })), ...(dependencies.scopedAccountingQuery ? await assertStage1eCrossCompanyIsolation({ createScopedQuery: dependencies.scopedAccountingQuery, fixture }) : {}) }),
    concurrencyRollback: async ({ fixture, server }) => runStage1eConcurrencyRollback({ request: dependencies.requestConcurrency || server?.request, query: await dependencies.assertionQuery(fixture), fixture, token: dependencies.accountingToken }),
    cleanup: dependencies.cleanupAccounting,
  });
}

export function createStage1eExecution(dependencies = {}) {
  const handlers = createStage1eBindings(dependencies);
  return ({ target, mode = "dry-run", authorization = false } = {}) => runStage1eAccounting({ target, handlers, mode, authorization });
}
