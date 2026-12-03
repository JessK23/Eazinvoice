import { HTTP_KYC_GATE_CASES } from "./kyc-http-gate-acceptance.mjs";

export async function persistKyc4bScenarios({ query, scenarios } = {}) {
  if (typeof query !== "function") throw new Error("KYC scenario persistence requires setup query");
  if (!scenarios || Object.keys(scenarios).length !== HTTP_KYC_GATE_CASES.length) throw new Error("All eight KYC scenarios are required");
  for (const id of HTTP_KYC_GATE_CASES) {
    const scenario = scenarios[id]; if (!scenario?.caseId || !scenario.userId || !scenario.businessId) throw new Error(`Incomplete KYC scenario: ${id}`);
    await query("insert into kyc_verification_cases (id,user_id,business_id,subscriber_type,current_verification_state,state) values ($1,$2,$3,$4,$5,$6)", [scenario.caseId, scenario.userId, scenario.businessId, "company", scenario.currentVerificationState || scenario.state, scenario.state]);
    await query("insert into kyc_consents (id,case_id,user_id,business_id,provider,purpose,version,granted_at,withdrawn_at) values ($1,$2,$3,$4,$5,$6,$7,now(),$8)", [`consent-${scenario.caseId}`, scenario.caseId, scenario.userId, scenario.businessId, "fixture", "KYC-4B", "1", scenario.consent === "withdrawn" ? new Date().toISOString() : null]);
    if (scenario.evidence !== "absent") await query("insert into kyc_evidence (id,case_id,user_id,business_id,provider,evidence_type,evidence_hash,expires_at,invalidated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [`evidence-${scenario.caseId}`, scenario.caseId, scenario.userId, scenario.businessId, scenario.source || "fixture", "online_verification", `hash-${scenario.caseId}`, scenario.evidence === "expired" ? new Date(Date.now() - 1000).toISOString() : null, scenario.evidence === "invalidated" ? new Date().toISOString() : null]);
    if (scenario.actorType) await query("insert into kyc_decisions (id,case_id,user_id,business_id,decision,reason_code,actor_type,actor_id,is_current) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [`decision-${scenario.caseId}`, scenario.caseId, scenario.userId, scenario.businessId, "verified", "fixture", scenario.actorType, scenario.actorType === "HUMAN" ? "fixture-human" : "fixture-service", true]);
  }
  return { persisted: HTTP_KYC_GATE_CASES.length };
}

export async function executeKyc4bAuthenticatedCases({ request, scenarios } = {}) {
  if (typeof request !== "function") throw new Error("Authenticated HTTP request function is required");
  const results = [];
  for (const id of HTTP_KYC_GATE_CASES) {
    const scenario = scenarios?.[id]; if (!scenario?.path) throw new Error(`Missing HTTP scenario path: ${id}`);
    const response = await request(scenario.path, { method: scenario.method || "POST", headers: scenario.headers, body: scenario.body });
    if (scenario.expectedStatus !== undefined && response?.status !== scenario.expectedStatus) {
      throw new Error(`Unexpected HTTP status for ${id}: ${response?.status}`);
    }
    if (typeof scenario.assertPayload === "function") scenario.assertPayload(response?.payload ?? response?.body ?? null);
    results.push({ id, status: response?.status, payload: response?.payload ?? response?.body ?? null });
  }
  return { results, passed: results.length };
}
