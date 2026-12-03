import assert from "node:assert/strict";
import test from "node:test";
import { createApi } from "../apps/api/src/index.js";
import { createStore } from "../apps/api/src/store.js";

async function scenario() {
  const store = createStore({}, { persist: false, useSupabaseEmailOtp: false });
  const api = createApi({ store });
  const owner = api.createUser({ name: "Subscription Owner", email: `subscription-${Date.now()}@example.test` });
  const business = (await api.listBusinessWorkspaces(owner))[0];
  return { api, store, owner, businessId: business.businessId };
}

test("free usage is company-scoped and counts only finalized documents", async () => {
  const s = await scenario();
  const draft = s.api.createInvoice({ businessId: s.businessId, items: [{ description: "Draft", quantity: 1, rate: 10 }] }, { user: s.owner, businessId: s.businessId });
  assert.equal(s.store.countFreePlanUsageForBusiness(s.businessId).finalizedInvoicesTotal, 0);
  s.api.finalizeInvoice(draft.id, { businessId: s.businessId }, { user: s.owner, businessId: s.businessId });
  assert.equal(s.store.countFreePlanUsageForBusiness(s.businessId).finalizedInvoicesTotal, 1);
});

test("ordinary KYC status does not unlock monthly free limits", async () => {
  const s = await scenario();
  const before = s.api.getFreePlanSummary(s.owner, { businessId: s.businessId });
  assert.equal(before.verification.authoritative, false);
  assert.equal(before.limits.finalizedInvoicesTotal, 5);
  s.api.updateCompany(s.businessId, { kycStatus: "verified", reviewStatus: "approved" });
  const after = s.api.getFreePlanSummary(s.owner, { businessId: s.businessId });
  assert.equal(after.verification.authoritative, false);
  assert.equal(after.limits.finalizedInvoicesTotal, 5);
  assert.equal(after.limits.finalizedPurchaseOrdersTotal, 3);
  assert.equal(after.limits.customers, 3);
});

test("team seats use the canonical additional-member allowance", async () => {
  const s = await scenario();
  assert.throws(() => s.api.createTeamMember(s.owner, { email: "free-member@example.test", role: "viewer" }, { businessId: s.businessId, previewPlan: "standard" }), /Team access is available/i);
});
