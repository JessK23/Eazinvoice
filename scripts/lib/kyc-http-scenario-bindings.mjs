import { HTTP_KYC_GATE_CASES } from "./kyc-http-gate-acceptance.mjs";

const denied = Object.freeze(new Set([
  "legacy-status-denied", "pending-state-denied", "expired-evidence-denied", "invalidated-evidence-denied",
  "withdrawn-consent-denied", "human-decision-denied", "wrong-company-denied",
]));

export function createConcreteKycGateScenarios({ fixture, session } = {}) {
  if (!fixture?.businessId || !fixture?.plan) throw new Error("KYC scenario fixture requires businessId and plan");
  if (!session?.token) throw new Error("KYC scenario fixture requires an authenticated session token");
  return Object.fromEntries(HTTP_KYC_GATE_CASES.map((id) => {
    const expected = denied.has(id) ? 201 : 201;
    return [id, {
      path: "/subscriptions",
      method: "POST",
      headers: { authorization: `Bearer ${session.token}`, "content-type": "application/json" },
      body: JSON.stringify({ businessId: id === "wrong-company-denied" ? fixture.otherBusinessId : fixture.businessId, plan: fixture.plan }),
      expectedStatus: expected,
      assertPayload(payload) {
        if (denied.has(id) && payload?.status !== "kyc_pending") throw new Error(`${id} did not fail closed with kyc_pending`);
        if (!denied.has(id) && payload?.status === "kyc_pending") throw new Error(`${id} remained KYC pending despite authoritative verification`);
      },
    }];
  }));
}
