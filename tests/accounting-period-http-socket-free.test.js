import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "../apps/api/src/server.js";
import { createStore } from "../apps/api/src/store.js";

function responseDouble() {
  let done;
  const completion = new Promise((resolve) => { done = resolve; });
  const chunks = [];
  return {
    statusCode: 200,
    headersSent: false,
    setHeader() {},
    writeHead(status, headers = {}) { this.statusCode = status; this.headersSent = true; this.headers = headers; },
    write(chunk) { chunks.push(Buffer.from(chunk)); this.headersSent = true; },
    end(chunk = "") { if (chunk) chunks.push(Buffer.from(chunk)); this.headersSent = true; done(); },
    async result() { await completion; const text = Buffer.concat(chunks).toString(); return { status: this.statusCode, body: text ? JSON.parse(text) : null }; },
  };
}

function request(path, token = "session-a") {
  return { method: "GET", url: path, headers: token ? { authorization: `Bearer ${token}` } : {}, socket: { remoteAddress: "127.0.0.1" }, on() {}, once() {}, readable: true };
}

function harness({ authorized = true } = {}) {
  let queryCount = 0;
  const client = {
    async query(sql, values) {
      queryCount += 1;
      if (sql.startsWith("select id, business_id")) return { rows: [{ id: "period-1", business_id: values[0], period_key: "2026-01", status: "open" }] };
      return { rows: [] };
    },
    release() {},
  };
  const pool = { async connect() { return client; }, async query() { return { rows: [] }; } };
  const brokerPool = { async query() { return { rows: [{ capability: "signed-capability" }] }; } };
  const store = createStore({ users: [{ id: "user-a", accountStatus: "active", role: "user" }], businesses: [{ id: "biz-a", businessId: "biz-a", ownerUserId: "user-b", status: "active", name: "A" }] }, { persist: false, useSupabaseEmailOtp: false });
  const server = createServer({
    store,
    postgresPool: pool,
    postgresBrokerPool: brokerPool,
    sessionAdapter: { async get({ token }) { return token === "session-a" ? { id: "user-a", userId: "user-a", sessionId: "session-a", valid: true } : null; }, async revoke() {} },
    identityRepository: {
      async findUserById(id) { return id === "user-a" ? { id, accountStatus: "active", role: "user" } : null; },
      async findCompanyById(id) { return id === "biz-a" ? { id, ownerUserId: "user-b", status: "active", name: "A" } : null; },
      async resolveAuthorizedBusiness(userId, businessId) { return authorized && userId === "user-a" && businessId === "biz-a" ? { userId, businessId, status: "active", role: "owner" } : null; },
    },
    persist: false,
    useSupabaseEmailOtp: false,
  });
  return { server, get queryCount() { return queryCount; } };
}

async function invoke(harness, path, token) {
  const response = responseDouble();
  await harness.server.listeners("request")[0](request(path, token), response);
  return response.result();
}

test("actual accounting-period route uses verified session and returns scoped periods", async () => {
  const h = harness();
  const result = await invoke(h, "/accounting/periods?businessId=biz-a");
  assert.equal(result.status, 200);
  assert.equal(result.body[0].businessId, "biz-a");
});

test("actual accounting-period route rejects missing selection before querying", async () => {
  const h = harness();
  const result = await invoke(h, "/accounting/periods");
  assert.equal(result.status, 402);
  assert.equal(h.queryCount, 0);
});

test("actual accounting-period route denies unauthorized company before querying periods", async () => {
  const h = harness({ authorized: false });
  const result = await invoke(h, "/accounting/periods?businessId=biz-a");
  assert.equal(result.status, 403);
  assert.equal(h.queryCount, 0);
});
