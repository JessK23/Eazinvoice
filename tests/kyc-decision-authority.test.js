import assert from "node:assert/strict";
import test from "node:test";
import { createKycDecisionAuthority } from "../apps/api/src/kyc-decision-authority.js";

function authority() {
  const records = [];
  return {
    records,
    service: createKycDecisionAuthority({
      idFactory: () => "decision-1",
      repository: { commitDecision: async (record) => { records.push(record); return record; } },
    }),
  };
}

test("ordinary users cannot approve their own verification", async () => {
  const { service } = authority();
  await assert.rejects(() => service.submit({ userId: "user-a", permissions: ["kyc-review"] }, {
    businessId: "business-a", caseId: "case-a", subjectUserId: "user-a", decision: "approved", verificationMethod: "manual_review", reason: "reviewed",
  }), /cannot approve their own/i);
});

test("provider verification requires a trusted service and evidence", async () => {
  const { service } = authority();
  await assert.rejects(() => service.submit({ userId: "reviewer", permissions: ["kyc-review"] }, {
    businessId: "business-a", caseId: "case-a", subjectUserId: "user-a", decision: "approved", verificationMethod: "online_provider", reason: "provider",
  }), /trusted service principal/i);
  await assert.rejects(() => service.submit({ userId: "provider-1", actorType: "AUTOMATED_SERVICE", trustedService: true }, {
    businessId: "business-a", caseId: "case-a", subjectUserId: "user-a", decision: "approved", verificationMethod: "online_provider", reason: "provider",
  }), /evidence reference/i);
});

test("authorized manual review cannot impersonate provider verification", async () => {
  const { service, records } = authority();
  const result = await service.submit({ userId: "reviewer", permissions: ["kyc-review"] }, {
    businessId: "business-a", caseId: "case-a", subjectUserId: "user-a", decision: "approved", verificationMethod: "manual_review", reason: "documents reviewed",
  });
  assert.equal(result.trustedSource, "manual_reviewer");
  assert.equal(result.reviewerUserId, "reviewer");
  assert.equal(result.providerIdentity, null);
  assert.equal(records.length, 1);
});

test("rejection and revocation preserve decision identity and reason", async () => {
  const { service } = authority();
  const rejected = await service.submit({ userId: "reviewer", permissions: ["kyc-review"] }, {
    businessId: "business-a", caseId: "case-a", subjectUserId: "user-a", decision: "rejected", verificationMethod: "manual_review", reason: "insufficient evidence",
  });
  const revoked = await service.submit({ userId: "reviewer", permissions: ["kyc-review"] }, {
    businessId: "business-a", caseId: "case-a", subjectUserId: "user-a", decision: "revoked", verificationMethod: "manual_review", reason: "evidence expired", supersedesDecisionId: rejected.decisionId,
  });
  assert.equal(revoked.supersedesDecisionId, rejected.decisionId);
});
