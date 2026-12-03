import { HTTP_KYC_GATE_CASES } from "./kyc-http-gate-acceptance.mjs";

export const KYC_HTTP_GATE_FIXTURE_PLANS = Object.freeze({
  "legacy-status-denied": { state: "verified", authoritativeEvidence: false, expectedStatus: 403 },
  "pending-state-denied": { state: "pending", authoritativeEvidence: false, expectedStatus: 403 },
  "expired-evidence-denied": { state: "verified", evidence: "expired", expectedStatus: 403 },
  "invalidated-evidence-denied": { state: "verified", evidence: "invalidated", expectedStatus: 403 },
  "withdrawn-consent-denied": { state: "verified", consent: "withdrawn", expectedStatus: 403 },
  "human-decision-denied": { state: "verified", actorType: "HUMAN", expectedStatus: 403 },
  "wrong-company-denied": { state: "verified", company: "other", expectedStatus: 403 },
  "automated-provider-verified-allowed": { state: "verified", actorType: "AUTOMATED_SERVICE", source: "online_provider", evidence: "valid", consent: "active", expectedStatus: 200 },
});

export function createKycHttpGateFixtureOrchestrator({ createFixture, request } = {}) {
  if (typeof createFixture !== "function") throw new Error("KYC HTTP fixture orchestration requires createFixture");
  if (typeof request !== "function") throw new Error("KYC HTTP fixture orchestration requires an authenticated request function");
  return async function setup({ target } = {}) {
    const fixture = await createFixture({ target, plans: KYC_HTTP_GATE_FIXTURE_PLANS });
    if (!fixture || typeof fixture.cleanup !== "function") throw new Error("Fixture setup must return cleanup()");
    const caseDefinitions = Object.fromEntries(HTTP_KYC_GATE_CASES.map((id) => [id, async () => {
      const scenario = fixture.scenarios?.[id];
      if (!scenario) throw new Error(`Missing synthetic scenario: ${id}`);
      const response = await request(scenario.path, { method: scenario.method || "POST", headers: scenario.headers, body: scenario.body });
      const expectedStatus = scenario.expectedStatus ?? KYC_HTTP_GATE_FIXTURE_PLANS[id].expectedStatus;
      if (response?.status !== expectedStatus) throw new Error(`${id} expected HTTP ${expectedStatus}, received ${response?.status}`);
      if (typeof scenario.assertPayload === "function") await scenario.assertPayload(response.payload ?? response.body ?? null);
      return { id, status: response.status };
    }]));
    return { caseDefinitions, cleanup: fixture.cleanup, summary: { synthetic: true, caseCount: HTTP_KYC_GATE_CASES.length } };
  };
}
