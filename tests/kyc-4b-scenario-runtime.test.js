import test from "node:test";
import assert from "node:assert/strict";
import { executeKyc4bAuthenticatedCases, persistKyc4bScenarios } from "../scripts/lib/kyc-4b-scenario-runtime.mjs";
import { createConcreteKycGateScenarios } from "../scripts/lib/kyc-http-scenario-bindings.mjs";

const core = { runId: "r21", userId: "kyc4b_r21_user", businessId: "kyc4b_r21_business", otherBusinessId: "kyc4b_r21_other" };

test("scenario persistence performs concrete case/consent/evidence/decision calls", async () => {
  const scenarios = createConcreteKycGateScenarios({ fixture: { businessId: core.businessId, otherBusinessId: core.otherBusinessId, plan: "basic" }, session: { token: "t" } });
  for (const [id, scenario] of Object.entries(scenarios)) { scenario.caseId = `case-${id}`; scenario.userId = core.userId; scenario.businessId = core.businessId; scenario.state = id === "automated-provider-verified-allowed" ? "verified" : "pending"; scenario.currentVerificationState = id === "pending-state-denied" ? "pending_review" : scenario.state; scenario.consent = id === "withdrawn-consent-denied" ? "withdrawn" : "granted"; scenario.evidence = id === "expired-evidence-denied" ? "expired" : id === "invalidated-evidence-denied" ? "invalidated" : id === "pending-state-denied" ? "absent" : "valid"; scenario.actorType = id === "human-decision-denied" ? "HUMAN" : id === "automated-provider-verified-allowed" ? "SYSTEM" : undefined; }
  const queries = []; const result = await persistKyc4bScenarios({ scenarios, query: async (sql) => { queries.push(sql); return { rows: [] }; } });
  assert.equal(result.persisted, 8); assert.ok(queries.some((sql) => sql.includes("kyc_verification_cases"))); assert.ok(queries.some((sql) => sql.includes("kyc_consents")));
});

test("authenticated case executor invokes HTTP transport eight times", async () => {
  const scenarios = createConcreteKycGateScenarios({ fixture: { businessId: "b1", otherBusinessId: "b2", plan: "basic" }, session: { token: "t" } });
  let calls = 0;
  const result = await executeKyc4bAuthenticatedCases({ scenarios, request: async () => ({ status: 201, payload: { status: ++calls === 8 ? "active" : "kyc_pending" } }) });
  assert.equal(result.passed, 8); assert.equal(result.results.length, 8);
});

test("scenario persistence and execution fail closed when inputs are incomplete", async () => {
  await assert.rejects(() => persistKyc4bScenarios({ query: async () => ({ rows: [] }), scenarios: {} }), /All eight/);
  await assert.rejects(() => executeKyc4bAuthenticatedCases({ request: async () => ({}) }), /Missing HTTP scenario path/);
});
