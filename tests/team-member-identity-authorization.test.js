import assert from "node:assert/strict";
import test from "node:test";
import { createApi } from "../apps/api/src/index.js";
import { createStore } from "../apps/api/src/store.js";

async function scenario() {
  const store = createStore({}, { persist: false, useSupabaseEmailOtp: false });
  const api = createApi({ store });
  const owner = api.createUser({ name: "Workspace Owner", email: "owner@example.test" });
  const business = (await api.listBusinessWorkspaces(owner))[0];
  api.createSubscription({
    userId: owner.id,
    businessId: business.businessId,
    plan: "business",
    amount: 9999,
    currency: "INR",
    billingCycle: "yearly",
    status: "active",
    gateway: "test",
    gatewayOrderId: `test-${owner.id}`,
  });
  return { api, store, owner, businessId: business.businessId };
}

test("unique non-admin identity remains eligible for Accountant access", async () => {
  const s = await scenario();
  const member = s.api.createTeamMember(s.owner, { email: "  accountant@example.test ", role: "accountant" }, { businessId: s.businessId });
  assert.equal(member.email, "accountant@example.test");
});

test("administrative identity is rejected regardless of email normalization", async () => {
  const s = await scenario();
  s.api.createUser({ name: "Admin", email: "admin@example.test", role: "admin", emailVerified: true });
  assert.throws(
    () => s.api.createTeamMember(s.owner, { email: " ADMIN@EXAMPLE.TEST ", role: "viewer" }, { businessId: s.businessId }),
    /Admin email addresses/i,
  );
});

test("duplicate normalized identities are rejected before membership creation", async () => {
  const s = await scenario();
  s.api.createUser({ name: "Duplicate A", email: "duplicate@example.test" });
  s.api.createUser({ name: "Duplicate B", email: " DUPLICATE@EXAMPLE.TEST " });
  const before = s.store.exportState().teamMembers.length;
  assert.throws(
    () => s.api.createTeamMember(s.owner, { email: "duplicate@example.test", role: "accountant" }, { businessId: s.businessId }),
    /multiple user identities/i,
  );
  assert.equal(s.store.exportState().teamMembers.length, before);
});
