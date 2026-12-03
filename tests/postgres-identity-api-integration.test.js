import test from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../apps/api/src/index.js";
import { createStore } from "../apps/api/src/store.js";

function apiWithIdentity(rows = [], users = new Map(), configuredStore = null) {
  const calls = [];
  const identityRepository = {
    async findUserById(id) {
      calls.push(["user", id]);
      return users.get(id) || null;
    },
    async listAuthorizedBusinesses(id) {
      calls.push(["businesses", id]);
      return rows;
    },
  };
  return { api: createApi({ store: configuredStore || createStore({}, { persist: false }), identityRepository }), calls };
}

test("PostgreSQL identity lookup is authoritative and does not fall back to store users", async () => {
  const fallback = { id: "user-a", email: "fallback@example.test" };
  const { api } = apiWithIdentity([], new Map());
  const resolved = await api.resolveAuthenticatedUser("user-a", fallback);
  assert.equal(resolved, null);
});

test("company listing returns only active PostgreSQL-authorized memberships", async () => {
  const { api, calls } = apiWithIdentity([
    {
      id: "biz-a",
      business_id: "biz-a",
      name: "Company A",
      legal_name: "Company A Pvt Ltd",
      status: "active",
      membership_status: "active",
      role: "owner",
    },
  ]);
  const companies = await api.listAuthorizedCompanies({ id: "user-a" });
  assert.deepEqual(companies.map((company) => company.id), ["biz-a"]);
  assert.deepEqual(calls, [["businesses", "user-a"]]);
});

test("company selection filters an unauthorized business without trusting caller input", async () => {
  const { api } = apiWithIdentity([
    { id: "biz-a", business_id: "biz-a", status: "active", membership_status: "active" },
  ]);
  await assert.rejects(
    () => api.listAuthorizedCompanies({ id: "user-a" }, { businessId: "biz-b" }),
    (error) => error.code === "TENANT_ACCESS_DENIED",
  );
});

test("business workspaces use the same PostgreSQL-authorized membership source", async () => {
  const { api } = apiWithIdentity([
    { id: "biz-a", business_id: "biz-a", name: "Company A", status: "active", membership_status: "active" },
  ]);
  const workspaces = await api.listBusinessWorkspaces({ id: "user-a" });
  assert.equal(workspaces[0].businessId, "biz-a");
  assert.equal(workspaces[0].membershipStatus, "active");
});

test("PostgreSQL mode does not mislabel legacy accounting events as PostgreSQL-authoritative", async () => {
  const store = {
    getBusinessById: (id) => id === "biz-a" ? { id, ownerUserId: "user-a" } : null,
  };
  const { api } = apiWithIdentity([], new Map(), store);
  await assert.rejects(
    () => api.listAccountingEventLedger({ id: "user-a" }, { businessId: "biz-a" }),
    (error) => error.code === "ACCOUNTING_EVENT_LEDGER_UNAVAILABLE",
  );
});
