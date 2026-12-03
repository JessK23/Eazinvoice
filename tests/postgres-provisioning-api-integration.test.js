import test from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../apps/api/src/index.js";
import { createStore } from "../apps/api/src/store.js";

function store() {
  return createStore({}, { persist: false });
}

test("PostgreSQL identity mode fails closed when canonical provisioning is unavailable", async () => {
  const api = createApi({
    store: store(),
    identityRepository: { listAuthorizedBusinesses: async () => [] },
  });
  await assert.rejects(
    () => api.createCompanyForUser({ id: "user-a" }, { name: "Company A" }),
    (error) => error.code === "PROVISIONING_UNAVAILABLE",
  );
});

test("company creation delegates to the canonical provisioner with the authenticated owner", async () => {
  const calls = [];
  const api = createApi({
    store: store(),
    identityRepository: { listAuthorizedBusinesses: async () => [] },
    companyProvisioner: {
      async provisionCompany(input) {
        calls.push(input);
        return { id: "biz-a", businessId: "biz-a", ownerUserId: input.ownerUserId, status: "active" };
      },
    },
  });
  const result = await api.createCompanyForUser({ id: "user-a" }, { name: "Company A" });
  assert.equal(result.ownerUserId, "user-a");
  assert.equal(calls[0].actorUserId, "user-a");
  assert.equal(calls[0].name, "Company A");
});

test("legacy mode retains the existing store-backed company creation path", async () => {
  const api = createApi({ store: store() });
  const result = await api.createCompanyForUser({ id: "user-a" }, { name: "Legacy Company" });
  assert.equal(result.name, "Legacy Company");
  assert.equal(result.ownerUserId, "user-a");
});
