import { createKycHttpGateFixtureOrchestrator } from "./kyc-http-gate-fixtures.mjs";

export async function createKycHttpApplicationComposition({ createServerAsync, serverOptions = {}, createFixture, createAuthenticatedRequest } = {}) {
  if (typeof createServerAsync !== "function") throw new Error("KYC composition requires createServerAsync");
  if (typeof createFixture !== "function") throw new Error("KYC composition requires fixture setup");
  if (typeof createAuthenticatedRequest !== "function") throw new Error("KYC composition requires authenticated request factory");
  const server = await createServerAsync({ ...serverOptions, environment: "test" });
  if (!server || typeof server.listen !== "function" || typeof server.close !== "function") throw new Error("KYC composition requires a real application server");
  let closed = false;
  const close = async () => { if (closed) return; closed = true; await server.close(); };
  try {
    await new Promise((resolve, reject) => { server.once?.("error", reject); server.listen(0, "127.0.0.1", resolve); });
    const address = server.address();
    const request = await createAuthenticatedRequest({ server, address });
    if (typeof request !== "function") throw new Error("Authenticated request factory must return a function");
    const setup = createKycHttpGateFixtureOrchestrator({ createFixture, request });
    return Object.freeze({ server, address, request, setup, async close() { await close(); } });
  } catch (error) { await close().catch(() => {}); throw error; }
}
