import assert from "node:assert/strict";
import test from "node:test";
import { createStore } from "../apps/api/src/store.js";

function storeWithUsers(users) {
  return createStore({ users }, { persist: false, useSupabaseEmailOtp: false });
}

function user(id, email, overrides = {}) {
  return {
    id,
    email,
    canonicalEmail: email.trim().toLowerCase(),
    emailVerified: true,
    mobileVerified: true,
    accountStatus: "active",
    subscriberType: "company",
    role: "user",
    ...overrides,
  };
}

test("email lookup normalizes case and surrounding whitespace", () => {
  const store = storeWithUsers([user("usr_1", "Owner@Example.Test")]);
  assert.equal(store.getUsersByEmail("  owner@example.test ").length, 1);
  assert.equal(store.getUserByEmail("  OWNER@EXAMPLE.TEST ").id, "usr_1");
});

test("email lookup returns no user for a missing identity", () => {
  const store = storeWithUsers([user("usr_1", "owner@example.test")]);
  assert.deepEqual(store.getUsersByEmail("missing@example.test"), []);
  assert.equal(store.getUserByEmail("missing@example.test"), null);
});

test("ambiguous email lookup fails closed instead of returning the first user", () => {
  const store = storeWithUsers([
    user("usr_1", "owner@example.test"),
    user("usr_2", " OWNER@example.test ", { emailVerified: false }),
  ]);
  assert.equal(store.getUsersByEmail("owner@example.test").length, 2);
  assert.equal(store.getUserByEmail("owner@example.test"), null);
});

test("ambiguous E2E identities fail before fixture mutation", () => {
  const store = storeWithUsers([
    user("usr_0020", "alpha@example.test"),
    user("usr_0021", "ALPHA@example.test"),
  ]);
  const before = store.exportState();
  assert.throws(
    () => store.readExistingE2eFixture({ owner: { email: "alpha@example.test" }, betaOwner: { email: "beta@example.test" } }),
    /ambiguous/i,
  );
  assert.deepEqual(store.exportState().businesses, before.businesses);
});
