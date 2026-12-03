import assert from "node:assert/strict";
import test from "node:test";
import { createPostgresKycDecisionRepository } from "../apps/api/src/postgres-kyc-decision-repository.js";

function poolFor({ identity = "eazinvoice_kyc_writer", failAt = null } = {}) {
  const queries = [];
  let count = 0;
  const client = { async query(text, values) { count += 1; queries.push({ text, values }); if (failAt === count) throw new Error("synthetic failure"); if (text.includes("current_user")) return { rows: [{ current_user: identity, session_user: identity }] }; if (text.includes("eazinvoice_commit_kyc_decision")) return { rowCount: 1, rows: [{ result_id: values[0], idempotent: false }] }; if (text.includes("SELECT id FROM public.kyc_verification_cases")) return { rowCount: 0, rows: [] }; if (text.includes("kyc_verification_cases")) return { rowCount: 1, rows: [{ id: "case-a", business_id: "business-a", user_id: "user-a" }] }; return { rowCount: 0, rows: [] }; }, release() {} };
  return { queries, connect: async () => client };
}

const record = { decisionId: "decision-1", caseId: "case-a", businessId: "business-a", subjectUserId: "user-a", decision: "approved", verificationMethod: "manual_review", trustedSource: "manual_reviewer", reviewerUserId: "reviewer", providerIdentity: null, evidenceReference: null, consentReference: null, reason: "reviewed", decidedAt: "2026-11-21T00:00:00.000Z", supersedesDecisionId: null };

test("KYC decision repository commits identity-checked decision and state transactionally", async () => {
  const pool = poolFor();
  const result = await createPostgresKycDecisionRepository({ pool }).commitDecision(record);
  assert.equal(result.decisionId, "decision-1");
  assert.equal(pool.queries.filter((q) => q.text === "COMMIT").length, 1);
  assert.ok(pool.queries.some((q) => q.text.includes("eazinvoice_commit_kyc_decision")));
});

test("unexpected writer identity fails closed", async () => {
  await assert.rejects(() => createPostgresKycDecisionRepository({ pool: poolFor({ identity: "eazinvoice_tenant_runtime" }) }).commitDecision(record), /identity verification failed/i);
});

test("transaction failures roll back and do not report approval", async () => {
  const pool = poolFor({ failAt: 3 });
  await assert.rejects(() => createPostgresKycDecisionRepository({ pool }).commitDecision(record), /synthetic failure/);
  assert.equal(pool.queries.filter((q) => q.text === "COMMIT").length, 0);
  assert.equal(pool.queries.filter((q) => q.text === "ROLLBACK").length, 1);
});

test("case resolution requires exactly one company-scoped subject case", async () => {
  const pool = poolFor();
  const repo = createPostgresKycDecisionRepository({ pool });
  await assert.rejects(() => repo.resolveCase({ businessId: "business-a", subjectUserId: "user-a" }), /case not found|ambiguous/i);
});
