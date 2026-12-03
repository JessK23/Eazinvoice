import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../apps/api/src/store.js";

function clone(value) {
  return JSON.parse(JSON.stringify(value ?? {}));
}

function fixtureInput(ownerEmail = "owner.fixture@example.test", betaOwnerEmail = "beta.fixture@example.test") {
  const user = (name, email) => ({
    name,
    email,
    phone: "+919999999991",
    mobileVerified: true,
    emailVerified: true,
    passwordHash: "test-only-password-hash",
    subscriberType: "company",
    registrant: { name, designation: "Owner", email, phone: "+919999999991" },
    role: "user",
  });
  return {
    owner: user("Fixture Owner", ownerEmail),
    betaOwner: user("Fixture Beta Owner", betaOwnerEmail),
    ownerSubscription: { plan: "business", amount: 9999, currency: "INR", billingCycle: "yearly", status: "active" },
    betaSubscription: { plan: "business", amount: 9999, currency: "INR", billingCycle: "yearly", status: "active" },
  };
}

function setup() {
  let authoritativeState = {};
  let mutationCount = 0;
  const persistenceAdapter = {
    load: () => clone(authoritativeState),
    async save(nextState) {
      authoritativeState = clone(nextState);
      return { version: 1 };
    },
    async mutateState(mutation) {
      mutationCount += 1;
      const outcome = await mutation(clone(authoritativeState));
      if (outcome?.persist !== false) authoritativeState = clone(outcome.state);
      return { ...outcome, state: clone(authoritativeState), version: mutationCount };
    },
  };
  return {
    store: createStore({}, { persistenceAdapter }),
    get state() { return clone(authoritativeState); },
    get mutationCount() { return mutationCount; },
  };
}

test("E2E fixture provisions all records in one authoritative mutation", async () => {
  const h = setup();
  const result = await h.store.createE2eFixture(fixtureInput());
  assert.equal(h.mutationCount, 1);
  assert.equal(result.idempotentReplay, false);
  assert.equal(h.state.users.length, 2);
  assert.equal(h.state.businesses.length, 2);
  assert.equal(h.state.subscriptions.length, 2);
  assert.equal(h.state.teamMembers.length, 1);
});

test("repeating the same complete fixture is idempotent and creates no duplicates", async () => {
  const h = setup();
  const input = fixtureInput();
  await h.store.createE2eFixture(input);
  const replay = await h.store.createE2eFixture(input);
  assert.equal(replay.idempotentReplay, true);
  assert.equal(h.state.users.length, 2);
  assert.equal(h.state.subscriptions.length, 2);
  assert.equal(h.state.teamMembers.length, 1);
});

test("a fixture failure leaves no partially persisted identities", async () => {
  const h = setup();
  const input = fixtureInput("same.fixture@example.test", "same.fixture@example.test");
  await assert.rejects(() => h.store.createE2eFixture(input), /already exists|incomplete|verified account/i);
  assert.equal((h.state.users || []).length, 0);
  assert.equal((h.state.businesses || []).length, 0);
  assert.equal((h.state.subscriptions || []).length, 0);
  assert.equal((h.state.teamMembers || []).length, 0);
});

test("an incomplete pre-existing fixture fails closed instead of creating duplicates", async () => {
  const h = setup();
  const input = fixtureInput("partial.fixture@example.test", "partial-beta.fixture@example.test");
  await h.store.createE2eFixture({ ...input, betaOwner: { ...input.betaOwner, email: "partial-beta.fixture@example.test" } });
  const partial = fixtureInput("partial.fixture@example.test", "new-beta.fixture@example.test");
  await assert.rejects(() => h.store.createE2eFixture(partial), /incomplete E2E fixture/i);
  assert.equal(h.state.users.length, 2);
});

test("guarded partial completion reuses compatible existing users and creates only dependencies", async () => {
  const input = fixtureInput("existing-alpha@example.test", "existing-beta@example.test");
  const seedUser = (source) => ({
    id: source.email.includes("alpha") ? "usr_0020" : "usr_0021",
    name: source.name,
    email: source.email,
    canonicalEmail: source.email,
    mobileVerified: true,
    emailVerified: true,
    subscriberType: "company",
    accountStatus: "active",
    role: "user",
    passwordHash: "redacted-test-hash",
  });
  const store = createStore({ users: [seedUser(input.owner), seedUser(input.betaOwner)] }, { persist: false, useSupabaseEmailOtp: false });
  const result = await store.createE2eFixture(input, { allowPartialExistingUsers: true, testOnly: true, trustedCaller: "guarded-e2e-session" });
  assert.equal(result.partialCompletion, true);
  assert.equal(result.owner.id, "usr_0020");
  assert.equal(result.betaOwner.id, "usr_0021");
  assert.equal(result.alphaBusiness.ownerUserId, "usr_0020");
  assert.equal(result.betaBusiness.ownerUserId, "usr_0021");
  assert.equal(store.exportState().users.length, 2);
  assert.equal(store.exportState().businesses.length, 2);
  const replay = await store.createE2eFixture(input, { allowPartialExistingUsers: true, testOnly: true, trustedCaller: "guarded-e2e-session" });
  assert.equal(replay.idempotentReplay, true);
  assert.equal(store.exportState().subscriptions.length, 2);
  assert.equal(store.exportState().teamMembers.length, 1);
});

test("partial completion requires the guarded internal caller", async () => {
  const input = fixtureInput("unguarded-alpha@example.test", "unguarded-beta@example.test");
  const seed = {
    users: [
      { id: "usr_0020", name: input.owner.name, email: input.owner.email, canonicalEmail: input.owner.email, mobileVerified: true, emailVerified: true, subscriberType: "company", accountStatus: "active", role: "user" },
      { id: "usr_0021", name: input.betaOwner.name, email: input.betaOwner.email, canonicalEmail: input.betaOwner.email, mobileVerified: true, emailVerified: true, subscriberType: "company", accountStatus: "active", role: "user" },
    ],
  };
  const store = createStore(seed, { persist: false, useSupabaseEmailOtp: false });
  await assert.rejects(() => store.createE2eFixture(input, { allowPartialExistingUsers: true, testOnly: true, trustedCaller: "user-controlled" }), /guarded internal caller/i);
  assert.equal(store.exportState().businesses.length, 2);
  assert.equal(store.exportState().subscriptions.length, 0);
});

test("read-only E2E session resolver replays a complete fixture without mutation", async () => {
  const h = setup();
  const input = fixtureInput("readonly-alpha@example.test", "readonly-beta@example.test");
  await h.store.createE2eFixture(input);
  const before = h.state;
  const result = h.store.readExistingE2eFixture(input);
  assert.equal(result.readOnly, true);
  assert.equal(result.alphaBusiness.ownerUserId, before.businesses[0].ownerUserId);
  assert.deepEqual(h.state, before);
  assert.equal(h.mutationCount, 1);
});

test("read-only E2E session resolver fails closed for incomplete fixtures", () => {
  const input = fixtureInput("readonly-missing-business@example.test", "readonly-missing-beta@example.test");
  const store = createStore({
    users: [
      { id: "usr_0020", name: input.owner.name, email: input.owner.email, canonicalEmail: input.owner.email, mobileVerified: true, emailVerified: true, subscriberType: "company", accountStatus: "active", role: "user" },
      { id: "usr_0021", name: input.betaOwner.name, email: input.betaOwner.email, canonicalEmail: input.betaOwner.email, mobileVerified: true, emailVerified: true, subscriberType: "company", accountStatus: "active", role: "user" },
    ],
  }, { persist: false, useSupabaseEmailOtp: false });
  const before = store.exportState();
  assert.throws(() => store.readExistingE2eFixture(input), /fixture is incomplete/i);
  assert.deepEqual(store.exportState(), before);
});
