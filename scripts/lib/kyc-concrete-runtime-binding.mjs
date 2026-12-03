import { createKycHttpGateFixtureOrchestrator } from "./kyc-http-gate-fixtures.mjs";

export function validateConcreteKycRuntimeDependencies({ postgresFixture, sessionFactory, scenarioBuilder } = {}) {
  if (typeof postgresFixture !== "function") throw new Error("Concrete KYC runtime requires PostgreSQL fixture setup");
  if (typeof sessionFactory !== "function") throw new Error("Concrete KYC runtime requires authenticated session setup");
  if (typeof scenarioBuilder !== "function") throw new Error("Concrete KYC runtime requires scenario endpoint mapping");
  return true;
}

export async function createConcreteKycRuntimeBinding({ createServerAsync, serverOptions = {}, postgresFixture, sessionFactory, scenarioBuilder } = {}) {
  if (typeof createServerAsync !== "function") throw new Error("Concrete KYC runtime requires createServerAsync");
  validateConcreteKycRuntimeDependencies({ postgresFixture, sessionFactory, scenarioBuilder });
  const target = await postgresFixture({ mode: "external-isolated", syntheticOnly: true });
  if (!target || typeof target.cleanup !== "function") throw new Error("PostgreSQL fixture must provide cleanup()");
  let server;
  try {
    server = await createServerAsync({ ...serverOptions, acceptanceMode: "kyc-4b", environment: "test", postgresTarget: target.connection, postgresPool: target.pool, sessionAdapter: target.sessionAdapter });
    await new Promise((resolve, reject) => { server.once?.("error", reject); server.listen(0, "127.0.0.1", resolve); });
    const session = await sessionFactory({ server, target: target.connection });
    if (!session?.request || typeof session.request !== "function") throw new Error("Session factory must return authenticated request()");
    const scenarios = await scenarioBuilder({ target: target.connection, session });
    const setup = createKycHttpGateFixtureOrchestrator({ createFixture: async () => ({ scenarios, cleanup: async () => {} }), request: session.request });
    return Object.freeze({ server, target, session, setup, async cleanup() { await server.close(); await target.cleanup(); } });
  } catch (error) {
    await server?.close?.().catch?.(() => {}); await target.cleanup().catch(() => {}); throw error;
  }
}
