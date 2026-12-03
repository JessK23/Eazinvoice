import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import test from "node:test";
import { createServer } from "../apps/api/src/server.js";
import { createStore } from "../apps/api/src/store.js";

function responseDouble(checkpoints) {
  const response = new EventEmitter();
  const chunks = [];
  let finish;
  response.completion = new Promise((resolve) => { finish = resolve; });
  response.statusCode = 200;
  response.headersSent = false;
  response.setHeader = () => {};
  response.writeHead = (status) => { response.statusCode = status; response.headersSent = true; checkpoints.push("H10 response serialized"); };
  response.write = (chunk) => { chunks.push(Buffer.from(chunk)); response.headersSent = true; };
  response.end = (chunk = "") => { if (chunk) chunks.push(Buffer.from(chunk)); response.headersSent = true; checkpoints.push("H11 response finished"); finish(); };
  response.readBody = () => { const raw = Buffer.concat(chunks).toString("utf8"); return raw ? JSON.parse(raw) : null; };
  return response;
}

function requestDouble(path, body, checkpoints, token = "token-a") {
  const request = Readable.from([Buffer.from(JSON.stringify(body))]);
  request.method = "POST";
  request.url = path;
  request.headers = { ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json" };
  request.socket = { remoteAddress: "127.0.0.1" };
  checkpoints.push("H02 request created");
  request.once("end", () => checkpoints.push("H03 request body delivered"));
  return request;
}

function candidateFixture({ sessionUser = "owner-a", sessionToken = "token-a", company = "biz-a", membership, brokerError, clientError, companyRecord, userOverrides = {}, postgresPoolOverride } = {}) {
  const checkpoints = [];
  const owner = { id: "owner-a", email: "owner-a@example.test", accountStatus: "active", role: "user", ...userOverrides };
  const member = { id: "member-a", email: "member-a@example.test", accountStatus: "active", role: "user" };
  const users = [owner, member].filter((user) => user.id === sessionUser || user.id === "owner-a" || user.id === "member-a");
  const store = createStore({ users, businesses: [{ id: "biz-a", name: "A", ownerUserId: "owner-a", status: "active" }, { id: "biz-b", name: "B", ownerUserId: "owner-b", status: "active" }] }, { persist: false, useSupabaseEmailOtp: false });
  const sessionAdapter = { async get({ token }) { return token === sessionToken ? (sessionUser === "member-a" ? member : owner) : null; }, async revoke() {} };
  const identityRepository = {
    async findUserById(id) { return users.find((user) => user.id === id) || null; },
    async findCompanyById(id) { return id === company ? (companyRecord || { id, name: id === "biz-a" ? "A" : "B", ownerUserId: id === "biz-a" ? "owner-a" : "owner-b", status: "active" }) : null; },
    async resolveAuthorizedBusiness(userId, businessId) {
      if (membership && userId === "member-a" && businessId === "biz-a") return { businessId, userId, ...membership };
      return null;
    },
  };
  const brokerPool = { async query(_sql, params) { if (brokerError) throw brokerError; checkpoints.push(params?.[3]); return { rows: [{ capability: "candidate-capability" }] }; } };
  const client = { async query(sql) { if (clientError) throw clientError; if (/select \* from public\.eazinvoice_(create|transition)_accounting_period_v1/.test(sql)) return { rows: [{ id: "period-1", business_id: company, period_type: "month", period_key: "2026-04", financial_year: "2026-27", start_date: "2026-04-01", end_date: "2026-04-30", status: "open", notes: null }] }; return { rows: [] }; }, release() {} };
  const postgresPool = postgresPoolOverride || { async connect() { return client; } };
  const server = createServer({ store, identityRepository, sessionAdapter, persist: false, useSupabaseEmailOtp: false, postgresPool, postgresBrokerPool: brokerPool, enableVersionedCapabilityRequester: true, enableAccountingPeriodWriteAdapters: true });
  return { server, checkpoints, sessionToken, company };
}

async function invokeCandidate(fixture, path, body, token = fixture.sessionToken) {
  const response = responseDouble(fixture.checkpoints);
  await fixture.server.listeners("request")[0](requestDouble(path, body, fixture.checkpoints, token), response);
  await response.completion;
  return { status: response.statusCode, body: response.readBody() };
}

test("candidate create completes through the real socket-free HTTP handler", async () => {
  const checkpoints = ["H01 candidate server constructed"];
  const user = { id: "owner-a", email: "owner-a@example.test", accountStatus: "active", role: "user" };
  const store = createStore({ users: [user], businesses: [{ id: "biz-a", name: "A", ownerUserId: "owner-a", status: "active" }] }, { persist: false, useSupabaseEmailOtp: false });
  const identityRepository = {
    async findUserById(id) { checkpoints.push("H05 session resolved"); return id === "owner-a" ? user : null; },
    async findCompanyById(id) { checkpoints.push("H06 company authorized"); return id === "biz-a" ? { id, name: "A", ownerUserId: "owner-a", status: "active" } : null; },
    async resolveAuthorizedBusiness() { return null; },
  };
  const sessionAdapter = { async get({ token }) { return token === "token-a" ? user : null; }, async revoke() {} };
  const brokerPool = { async query(_sql, params) { checkpoints.push(`H07 capability ${params[3]}`); return { rows: [{ capability: "candidate-capability" }] }; } };
  const client = { async query(sql) { if (/select \* from public\.eazinvoice_create_accounting_period_v1/.test(sql)) { checkpoints.push("H08 restricted adapter invoked"); return { rows: [{ id: "period-1", business_id: "biz-a", period_type: "month", period_key: "2026-04", status: "open" }] }; } return { rows: [] }; }, release() {} };
  const postgresPool = { async connect() { return client; } };
  const server = createServer({ store, identityRepository, sessionAdapter, persist: false, useSupabaseEmailOtp: false, postgresPool, postgresBrokerPool: brokerPool, enableVersionedCapabilityRequester: true, enableAccountingPeriodWriteAdapters: true });
  const request = requestDouble("/accounting/periods", { businessId: "biz-a", periodType: "month", periodKey: "2026-04", financialYear: "2026-27", startDate: "2026-04-01", endDate: "2026-04-30", notes: null }, checkpoints);
  const response = responseDouble(checkpoints);
  checkpoints.push("H04 real handler entered");
  const handler = server.listeners("request")[0];
  await Promise.race([handler(request, response), response.completion, new Promise((_, reject) => setTimeout(() => reject(new Error(`candidate request timeout after ${checkpoints.at(-1)}`)), 2000))]);
  const body = await Promise.race([response.completion.then(() => response.readBody()), new Promise((_, reject) => setTimeout(() => reject(new Error("response body timeout")), 500))]);
  assert.equal(response.statusCode, 201);
  assert.equal(body.id, "period-1");
  assert.equal(body.businessId, "biz-a");
  assert.equal(body.periodType, "month");
  assert.equal(body.periodKey, "2026-04");
  assert.equal(body.status, "open");
  assert.equal(body.notes, "");
  assert.equal(body.business_id, undefined);
  assert.ok(checkpoints.some((entry) => entry.startsWith("H07 capability accounting-period:create")));
  assert.ok(checkpoints.includes("H08 restricted adapter invoked"));
  server.close();
});

test("candidate status rejects unsupported lock through the real socket-free handler", async () => {
  const checkpoints = [];
  const user = { id: "owner-a", email: "owner-a@example.test", accountStatus: "active", role: "user" };
  const store = createStore({ users: [user], businesses: [{ id: "biz-a", name: "A", ownerUserId: "owner-a", status: "active" }] }, { persist: false, useSupabaseEmailOtp: false });
  const identityRepository = { async findUserById(id) { return id === "owner-a" ? user : null; }, async findCompanyById(id) { return id === "biz-a" ? { id, name: "A", ownerUserId: "owner-a", status: "active" } : null; }, async resolveAuthorizedBusiness() { return null; } };
  const sessionAdapter = { async get({ token }) { return token === "token-a" ? user : null; }, async revoke() {} };
  let brokerCalls = 0;
  const brokerPool = { async query() { brokerCalls += 1; return { rows: [{ capability: "unexpected" }] }; } };
  const postgresPool = { async connect() { throw new Error("transaction must not begin for lock"); } };
  const server = createServer({ store, identityRepository, sessionAdapter, persist: false, useSupabaseEmailOtp: false, postgresPool, postgresBrokerPool: brokerPool, enableVersionedCapabilityRequester: true, enableAccountingPeriodWriteAdapters: true });
  const response = responseDouble(checkpoints);
  await server.listeners("request")[0](requestDouble("/accounting/periods/status", { businessId: "biz-a", periodId: "period-1", action: "lock", reason: "x" }, checkpoints), response);
  await response.completion;
  assert.equal(response.statusCode, 400);
  assert.equal(brokerCalls, 0);
  server.close();
});

test("candidate create rejects missing and invalid sessions without invoking the broker", async () => {
  for (const token of [null, "invalid-token"]) {
    const fixture = candidateFixture();
    const result = await invokeCandidate(fixture, "/accounting/periods", { businessId: "biz-a", periodType: "month", periodKey: "2026-04" }, token);
    assert.equal(result.status, 401);
    assert.equal(fixture.checkpoints.some((entry) => entry.startsWith("accounting-period:")), false);
    fixture.server.close();
  }
});

test("candidate create rejects wrong company and missing accounting permission", async () => {
  const wrong = candidateFixture();
  const wrongResult = await invokeCandidate(wrong, "/accounting/periods", { businessId: "biz-b", periodType: "month", periodKey: "2026-04" });
  assert.equal(wrongResult.status, 403);
  assert.equal(wrong.checkpoints.some((entry) => entry.startsWith("accounting-period:")), false);
  wrong.server.close();

  const member = candidateFixture({ sessionUser: "member-a", membership: { role: "viewer", status: "active" } });
  const memberResult = await invokeCandidate(member, "/accounting/periods", { businessId: "biz-a", periodType: "month", periodKey: "2026-04" });
  assert.equal(memberResult.status, 403);
  assert.equal(member.checkpoints.some((entry) => entry.startsWith("accounting-period:")), false);
  member.server.close();
});

test("candidate status accepts canonical transitions and rejects malformed input", async () => {
  for (const action of ["soft_close", "close", "reopen"]) {
    const fixture = candidateFixture();
    const result = await invokeCandidate(fixture, "/accounting/periods/status", { businessId: "biz-a", periodId: "period-1", action, reason: "controlled test" });
    assert.equal(result.status, 200);
    assert.ok(fixture.checkpoints.includes("accounting-period:status"));
    fixture.server.close();
  }
  for (const body of [{ action: "unknown", reason: "x" }, { action: "close" }, { action: "close", reason: "   " }]) {
    const fixture = candidateFixture();
    const result = await invokeCandidate(fixture, "/accounting/periods/status", { businessId: "biz-a", periodId: "period-1", ...body });
    assert.equal(result.status, 400);
    assert.equal(fixture.checkpoints.some((entry) => entry.startsWith("accounting-period:")), false);
    fixture.server.close();
  }
});

test("candidate failures return non-success and never fall back to legacy execution", async () => {
  const brokerFailure = candidateFixture({ brokerError: new Error("broker unavailable") });
  const brokerResult = await invokeCandidate(brokerFailure, "/accounting/periods", { businessId: "biz-a", periodType: "month", periodKey: "2026-04" });
  assert.equal(brokerResult.status, 500);
  assert.equal(brokerResult.body?.id, undefined);
  brokerFailure.server.close();

  const poolFailure = candidateFixture({ postgresPoolOverride: { async connect() { throw new Error("pool unavailable"); } } });
  const poolResult = await invokeCandidate(poolFailure, "/accounting/periods/status", { businessId: "biz-a", periodId: "period-1", action: "close", reason: "x" });
  assert.equal(poolResult.status, 500);
  assert.equal(poolResult.body?.id, undefined);
  poolFailure.server.close();
});

test("candidate normalization rejects incomplete adapter rows without fabricating success", async () => {
  const fixture = candidateFixture({ postgresPoolOverride: { async connect() { return { async query() { return { rows: [{ id: "period-1", status: "open" }] }; }, release() {} }; } } });
  const result = await invokeCandidate(fixture, "/accounting/periods", { businessId: "biz-a", periodType: "month", periodKey: "2026-04" });
  assert.equal(result.status, 500);
  assert.match(result.body.error, /incomplete result/i);
  fixture.server.close();
});
