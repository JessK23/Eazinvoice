import assert from "node:assert/strict";
import test from "node:test";
import { createApi } from "../apps/api/src/index.js";

function makeStore() {
  const users = {
    ownerA: { id: "ownerA", role: "user" },
    ownerB: { id: "ownerB", role: "user" },
    admin: { id: "admin", role: "admin" },
    member: { id: "member", role: "user" },
  };
  const businesses = {
    bizA: { id: "bizA", ownerUserId: "ownerA" },
    bizB: { id: "bizB", ownerUserId: "ownerB" },
  };
  return {
    getUserById: (id) => users[id] || null,
    listSubscriptionsForUser: () => [{ status: "active", plan: "business" }],
    getBusinessById: (id) => businesses[id] || null,
    getBusinessWorkspaceAccess: (user, ownerUserId, businessId) => {
      const business = businesses[businessId];
      if (!business) return null;
      if (business.ownerUserId === user?.id) return { ownerUserId: user.id, businessId, source: "owned", permissions: { read: true, writeRecords: true } };
      if (user?.id === "member" && businessId === "bizA") return { ownerUserId: "ownerA", businessId, source: "team", permissions: { read: true, writeRecords: false } };
      if (user?.role === "admin") return { ownerUserId: business.ownerUserId, businessId, source: "admin", permissions: { read: true, writeRecords: true } };
      return null;
    },
  };
}

test("accounting requires an explicit company and authenticated actor", () => {
  const api = createApi({ store: makeStore() });
  assert.throws(() => api.resolveAccountingWorkspace(null, { businessId: "bizA" }), /authentication required/i);
  assert.throws(() => api.resolveAccountingWorkspace({ id: "ownerA" }, {}), /explicit company/i);
});

test("platform administrators cannot use the accounting boundary as a company bypass", () => {
  const api = createApi({ store: makeStore() });
  assert.throws(() => api.resolveAccountingWorkspace({ id: "admin", role: "admin" }, { businessId: "bizA" }), /membership is required/i);
});

test("shared financial workspace resolver rejects administrator cross-company access", () => {
  const api = createApi({ store: makeStore() });
  assert.throws(() => api.resolveRecordsWorkspaceAccess({ id: "admin", role: "admin" }, { businessId: "bizA" }, "read"), /membership is required/i);
});

test("accounting authorization remains company-scoped and permits assigned members", () => {
  const api = createApi({ store: makeStore() });
  assert.equal(api.resolveAccountingWorkspace({ id: "ownerA", role: "user" }, { businessId: "bizA" }).businessId, "bizA");
  assert.equal(api.resolveAccountingWorkspace({ id: "member", role: "user" }, { businessId: "bizA" }).businessId, "bizA");
  assert.throws(() => api.resolveAccountingWorkspace({ id: "ownerA", role: "user" }, { businessId: "bizB" }), /access denied/i);
});

test("owner identifiers cannot select a different accounting company", () => {
  const api = createApi({ store: makeStore() });
  assert.throws(() => api.resolveAccountingWorkspace({ id: "ownerA", role: "user" }, { businessId: "bizB", workspaceOwnerUserId: "ownerA" }), /access denied/i);
});

test("financial legacy operations fail closed when authoritative identity mode is enabled", () => {
  const api = createApi({
    store: makeStore(),
    identityRepository: {},
  });
  assert.throws(() => api.listInvoices({ id: "ownerA" }, { businessId: "bizA" }), /not yet migrated/i);
  assert.throws(() => api.createInvoice({ customerName: "Test" }, { user: { id: "ownerA" }, businessId: "bizA" }), /not yet migrated/i);
  assert.throws(() => api.executeYearEndClose({ id: "ownerA" }, {}, { businessId: "bizA" }), /not yet migrated/i);
});
