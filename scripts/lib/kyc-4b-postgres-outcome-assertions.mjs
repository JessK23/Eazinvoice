import { HTTP_KYC_GATE_CASES } from "./kyc-http-gate-acceptance.mjs";

const denied = new Set(HTTP_KYC_GATE_CASES.slice(0, 7));

export async function assertKyc4bPostgresOutcomes({ query, scenarios, httpResults } = {}) {
  if (typeof query !== "function") throw new Error("PostgreSQL outcome assertions require query");
  if (!scenarios || HTTP_KYC_GATE_CASES.some((id) => !scenarios[id])) throw new Error("All eight KYC scenarios are required");
  if (!Array.isArray(httpResults) || httpResults.length !== HTTP_KYC_GATE_CASES.length) throw new Error("All eight HTTP results are required");
  const byId = new Map(httpResults.map((result) => [result.id, result]));
  if (byId.size !== HTTP_KYC_GATE_CASES.length || HTTP_KYC_GATE_CASES.some((id) => !byId.has(id))) throw new Error("HTTP result registry mismatch");
  const assertions = [];
  for (const id of HTTP_KYC_GATE_CASES) {
    const scenario = scenarios[id];
    const http = byId.get(id);
    if (http.status !== scenario.expectedStatus) throw new Error(`HTTP status mismatch for ${id}`);
    const row = await query("select v.current_verification_state, v.current_decision_id, e.valid_evidence_count, s.subscription_status from kyc_verification_cases v left join (select case_id, count(*) filter (where invalidated_at is null and (expires_at is null or expires_at > now())) as valid_evidence_count from kyc_evidence group by case_id) e on e.case_id = v.id left join (select business_id, max(status) as subscription_status from subscriptions group by business_id) s on s.business_id = v.business_id where v.id = $1 and v.business_id = $2", [scenario.caseId, scenario.businessId]);
    const record = row?.rows?.[0];
    if (!record) throw new Error(`Missing authoritative PostgreSQL record for ${id}`);
    const pending = http.payload?.status === "kyc_pending";
    const shouldDeny = denied.has(id);
    if (shouldDeny !== pending) throw new Error(`HTTP outcome mismatch for ${id}`);
    if (shouldDeny && record.current_verification_state === "verified" && Number(record.valid_evidence_count || 0) > 0) throw new Error(`Denied case has eligible authoritative state: ${id}`);
    if (!shouldDeny && (record.current_verification_state !== "verified" || Number(record.valid_evidence_count || 0) < 1)) throw new Error(`Allowed case lacks eligible authoritative state: ${id}`);
    assertions.push({ id, passed: true });
  }
  return { asserted: assertions.length, assertions };
}
