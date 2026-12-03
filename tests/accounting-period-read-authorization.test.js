import assert from "node:assert/strict";
import test from "node:test";
import { createApi } from "../apps/api/src/index.js";
import { createStore } from "../apps/api/src/store.js";

function apiWithPlane(seen) {
  return createApi({
    store: createStore({}, { persist: false, useSupabaseEmailOtp: false }),
    companyDataPlane: {
      async transaction(context) { seen.push(context); return [{ id: "period-1", businessId: context.businessId }]; },
    },
  });
}

test("accounting-period reads require an explicit selected business", async () => {
  const seen = [];
  const api = apiWithPlane(seen);
  const user = { id: "user-a", role: "admin" };
  await assert.rejects(async () => api.listAccountingPeriods(user, {}), /explicit businessId/i);
  assert.deepEqual(seen, []);
});

test("accounting-period reads pass the selected company, actor and accounting-read scope", async () => {
  const seen = [];
  const api = apiWithPlane(seen);
  const result = await api.listAccountingPeriods({ id: "user-a", role: "admin" }, { businessId: "biz-a" });
  assert.deepEqual(result, [{ id: "period-1", businessId: "biz-a" }]);
  assert.deepEqual(seen, [{ businessId: "biz-a", userId: "user-a", permission: "accounting:read" }]);
});

test("platform-admin role does not substitute for a selected company", async () => {
  const seen = [];
  const api = apiWithPlane(seen);
  await assert.rejects(async () => api.listAccountingPeriods({ id: "admin", role: "admin" }, { workspaceOwnerUserId: "owner-a" }), /explicit businessId/i);
  assert.deepEqual(seen, []);
});

