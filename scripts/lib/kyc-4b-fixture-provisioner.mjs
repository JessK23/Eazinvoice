import { KYC_HTTP_GATE_FIXTURE_PLANS } from "./kyc-http-gate-fixtures.mjs";

export async function provisionKyc4bFixture({ adminQuery, runtimeConnection, createAuthenticatedSession, businessId = "kyc4b-biz-a", otherBusinessId = "kyc4b-biz-b", userId = "kyc4b-user", plan = "standard" } = {}) {
  if (typeof adminQuery !== "function") throw new Error("KYC-4B fixture requires an admin query function");
  if (!runtimeConnection) throw new Error("KYC-4B fixture requires the isolated runtime connection");
  if (typeof createAuthenticatedSession !== "function") throw new Error("KYC-4B fixture requires authenticated session provisioning");
  if (!String(process.env.NODE_ENV || "test").toLowerCase().includes("test")) throw new Error("Synthetic KYC-4B fixtures are test-only");
  const ids = Object.keys(KYC_HTTP_GATE_FIXTURE_PLANS).map((id) => `kyc4b-${id}`);
  for (const [index, id] of ids.entries()) {
    const caseId = id;
    const scenarioId = Object.keys(KYC_HTTP_GATE_FIXTURE_PLANS)[index];
    const plan = KYC_HTTP_GATE_FIXTURE_PLANS[scenarioId];
    await adminQuery("INSERT INTO kyc_verification_cases (id,user_id,business_id,subscriber_type,current_verification_state,state) VALUES ($1,$2,$3,$4,$5,$6)", [caseId, userId, plan.company === "other" ? otherBusinessId : businessId, "company", plan.state, plan.state]);
    await adminQuery("INSERT INTO kyc_consents (id,case_id,user_id,business_id,provider,purpose,version,granted_at,withdrawn_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now(),$8)", [`consent-${caseId}`, caseId, userId, businessId, "fixture", "KYC-4B", "1", plan.consent === "withdrawn" ? new Date().toISOString() : null]);
  }
  const session = await createAuthenticatedSession({ userId, businessId, otherBusinessId, plan });
  if (!session?.token || typeof session.request !== "function") throw new Error("Authenticated session provisioning returned no token/request");
  return { businessId, otherBusinessId, userId, plan, session, scenarios: Object.fromEntries(Object.keys(KYC_HTTP_GATE_FIXTURE_PLANS).map((id) => [id, { caseId: `kyc4b-${id}` }])), async cleanup() { await adminQuery("DELETE FROM kyc_consents WHERE case_id LIKE 'kyc4b-%'"); await adminQuery("DELETE FROM kyc_verification_cases WHERE id LIKE 'kyc4b-%'"); } };
}
