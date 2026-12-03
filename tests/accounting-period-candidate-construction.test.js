import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "../apps/api/src/server.js";
import { createStore } from "../apps/api/src/store.js";

function constructionDependencies(checkpoint) {
  const user = { id: "owner-a", email: "owner-a@example.test", accountStatus: "active", role: "user" };
  const store = createStore({ users: [user], businesses: [{ id: "biz-a", name: "A", ownerUserId: "owner-a", status: "active" }] }, { persist: false, useSupabaseEmailOtp: false });
  const sessionAdapter = { async get() { throw new Error("session lookup must not occur during construction"); }, async revoke() {} };
  const identityRepository = {
    async findUserById() { throw new Error("user lookup must not occur during construction"); },
    async findCompanyById() { throw new Error("company lookup must not occur during construction"); },
    async resolveAuthorizedBusiness() { throw new Error("membership lookup must not occur during construction"); },
  };
  const failPool = (name) => ({
    async query() { throw new Error(`${name}.query must not occur during construction`); },
    async connect() { throw new Error(`${name}.connect must not occur during construction`); },
  });
  checkpoint("C02 fake dependencies created");
  const postgresPool = failPool("postgresPool");
  const postgresBrokerPool = failPool("postgresBrokerPool");
  checkpoint("C03 fake PostgreSQL pools created");
  return { store, sessionAdapter, identityRepository, postgresPool, postgresBrokerPool };
}

function construct(candidate) {
  const checkpoints = ["C01 test setup started"];
  const deps = constructionDependencies((entry) => checkpoints.push(entry));
  checkpoints.push("C05 trusted server options assembled");
  let callbackValue = null;
  checkpoints.push("C06 server factory invoked");
  const server = createServer({
    ...deps,
    persist: false,
    useSupabaseEmailOtp: false,
    enableVersionedCapabilityRequester: candidate,
    enableAccountingPeriodWriteAdapters: candidate,
    onVersionedCapabilityRequesterConstructed: () => checkpoints.push("C04 versioned capability requester constructed"),
    onAccountingPeriodWriteAdaptersConstructed: (value) => { callbackValue = value; checkpoints.push("C08 restricted adapters constructed"); },
  });
  checkpoints.push("C09 HTTP request handler available");
  assert.equal(typeof server.listeners("request")[0], "function");
  checkpoints.push("C10 server factory returned");
  assert.equal(Object.prototype.hasOwnProperty.call(server, "eazinvoiceVersionedCapabilityRequester"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(server, "accountingPeriodWriteAdapters"), false);
  if (candidate) assert.equal(typeof callbackValue?.create, "function");
  checkpoints.push("C11 test cleanup completed");
  return checkpoints;
}

test("candidate construction probe: gate disabled", () => {
  const checkpoints = construct(false);
  assert.deepEqual(checkpoints, [
    "C01 test setup started", "C02 fake dependencies created", "C03 fake PostgreSQL pools created",
    "C05 trusted server options assembled", "C06 server factory invoked", "C09 HTTP request handler available",
    "C10 server factory returned", "C11 test cleanup completed",
  ]);
});

test("candidate construction probe: gate enabled", () => {
  const checkpoints = construct(true);
  assert.deepEqual(checkpoints, [
    "C01 test setup started", "C02 fake dependencies created", "C03 fake PostgreSQL pools created",
    "C05 trusted server options assembled", "C06 server factory invoked", "C04 versioned capability requester constructed",
    "C08 restricted adapters constructed", "C09 HTTP request handler available", "C10 server factory returned",
    "C11 test cleanup completed",
  ]);
});
