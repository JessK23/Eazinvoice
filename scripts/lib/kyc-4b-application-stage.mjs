import { HTTP_KYC_GATE_CASES } from "./kyc-http-gate-acceptance.mjs";

export function buildKyc4bScenarioFixtures({ core, runId = core?.runId } = {}) {
  if (!core?.userId || !core?.businessId || !core?.otherBusinessId || !runId) throw new Error("KYC scenario fixtures require a complete core fixture");
  const common = { userId: core.userId, businessId: core.businessId, casePrefix: `kyc4b_${runId}_` };
  return Object.fromEntries(HTTP_KYC_GATE_CASES.map((id) => [id, { ...common, caseId: `kyc4b_${runId}_${id}`, businessId: id === "wrong-company-denied" ? core.otherBusinessId : core.businessId, state: id === "pending-state-denied" ? "pending" : "verified", currentVerificationState: id === "pending-state-denied" ? "pending_review" : "verified", evidence: id.includes("expired") ? "expired" : id.includes("invalidated") ? "invalidated" : id === "automated-provider-verified-allowed" ? "valid" : "absent", consent: id === "withdrawn-consent-denied" ? "withdrawn" : "active", actorType: id === "human-decision-denied" ? "HUMAN" : id === "automated-provider-verified-allowed" ? "AUTOMATED_SERVICE" : null, source: id === "automated-provider-verified-allowed" ? "online_provider" : null }]));
}

export async function startKyc4bApplication({ createServerAsync, target, core, postgresPool, globalStateService, companyDataPlane, sessionAdapter, runId, acceptanceMode = "kyc-4b", legacyFinancialStoreGuard = false, onLegacyFinancialStoreViolation } = {}) {
  if (typeof createServerAsync !== "function") throw new Error("KYC application stage requires createServerAsync");
  if (!target?.owned || !target?.runId || target.runId !== runId) throw new Error("KYC application target ownership mismatch");
  if (!postgresPool || !globalStateService || !companyDataPlane || !sessionAdapter) throw new Error("KYC application stage requires explicit PostgreSQL, global-state, company-data and session dependencies");
  const scenarios = buildKyc4bScenarioFixtures({ core, runId });
  const server = await createServerAsync({ acceptanceMode, environment: "test", postgresPool, globalStateService, companyDataPlane, sessionAdapter, kycScenarioFixtures: scenarios, legacyFinancialStoreGuard, onLegacyFinancialStoreViolation });
  if (!server || typeof server.listen !== "function" || typeof server.close !== "function") throw new Error("KYC application factory returned no server");
  return { server, scenarios };
}
