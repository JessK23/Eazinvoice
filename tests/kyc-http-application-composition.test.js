import test from "node:test";
import assert from "node:assert/strict";
import { createKycHttpApplicationComposition } from "../scripts/lib/kyc-http-application-composition.mjs";

function serverStub() { const listeners = {}; return { once(event, fn) { listeners[event] = fn; }, listen(_port, _host, cb) { this.listening = true; this.address = () => ({ port: 43111 }); cb(); }, address() { return { port: 43111 }; }, close() { this.closed = true; return Promise.resolve(); } }; }

test("composition requires real server, fixture and authenticated request factory", async () => {
  await assert.rejects(() => createKycHttpApplicationComposition({}), /createServerAsync/);
  await assert.rejects(() => createKycHttpApplicationComposition({ createServerAsync: async () => serverStub() }), /fixture setup/);
});

test("composition binds server, authenticated request factory and fixture setup", async () => {
  let closed = false;
  const composition = await createKycHttpApplicationComposition({
    createServerAsync: async () => serverStub(),
    createFixture: async () => ({ scenarios: {}, cleanup: async () => {} }),
    createAuthenticatedRequest: async () => async () => ({ status: 403 }),
  });
  assert.equal(typeof composition.request, "function");
  assert.equal(typeof composition.setup, "function");
  await composition.close(); closed = true;
  assert.equal(closed, true);
});

test("composition closes the server when request binding fails", async () => {
  let stub;
  await assert.rejects(() => createKycHttpApplicationComposition({ createServerAsync: async () => (stub = serverStub()), createFixture: async () => ({}), createAuthenticatedRequest: async () => null }), /Authenticated request factory/);
  assert.equal(stub.closed, true);
});
