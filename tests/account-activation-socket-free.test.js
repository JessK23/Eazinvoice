import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "../apps/api/src/server.js";
import { createStore } from "../apps/api/src/store.js";

const userRows = {
  ownerA: { id: "owner-a", email: "owner-a@example.test", accountStatus: "active", role: "user" },
  ownerB: { id: "owner-b", email: "owner-b@example.test", accountStatus: "active", role: "user" },
  member: { id: "member", email: "member@example.test", accountStatus: "active", role: "user" },
  admin: { id: "admin", email: "admin@example.test", accountStatus: "active", role: "admin", isAdmin: true },
  inactive: { id: "inactive", email: "inactive@example.test", accountStatus: "suspended", role: "user" },
};

const companies = {
  "biz-a": { id: "biz-a", businessId: "biz-a", name: "Company A", ownerUserId: "owner-a", status: "active" },
  "biz-b": { id: "biz-b", businessId: "biz-b", name: "Company B", ownerUserId: "owner-b", status: "active" },
};

const baseMemberships = {
  "biz-a:member": { businessId: "biz-a", userId: "member", status: "active", role: "viewer" },
  "biz-b:member": { businessId: "biz-b", userId: "member", status: "active", role: "viewer" },
  "biz-a:admin": { businessId: "biz-a", userId: "admin", status: "active", role: "admin" },
};

const tokenRows = {
  ownerAToken: userRows.ownerA,
  ownerBToken: userRows.ownerB,
  memberToken: userRows.member,
  adminToken: userRows.admin,
  inactiveToken: userRows.inactive,
};

function responseDouble() {
  let resolveCompletion;
  const completion = new Promise((resolve) => { resolveCompletion = resolve; });
  const headers = new Map();
  const chunks = [];
  return {
    statusCode: 200,
    headersSent: false,
    setHeader(name, value) { headers.set(String(name).toLowerCase(), value); },
    getHeader(name) { return headers.get(String(name).toLowerCase()); },
    writeHead(statusCode, values = {}) { this.statusCode = statusCode; this.headersSent = true; for (const [name, value] of Object.entries(values)) this.setHeader(name, value); },
    write(chunk) { chunks.push(Buffer.from(chunk)); this.headersSent = true; },
    end(chunk = "") { if (chunk) chunks.push(Buffer.from(chunk)); this.headersSent = true; resolveCompletion(); },
    async result() { await completion; const raw = Buffer.concat(chunks).toString("utf8"); let body = raw; try { body = raw ? JSON.parse(raw) : null; } catch {} return { status: this.statusCode, headers, body }; },
  };
}

function requestDouble(path, token) {
  return { method: "GET", url: path, headers: token ? { authorization: `Bearer ${token}` } : {}, socket: { remoteAddress: "127.0.0.1" }, on() {}, once() {}, readable: true };
}

function makeHarness({ sessionTokens = tokenRows, memberships = baseMemberships, identity = true, session = true, companyFailure = false } = {}) {
  const calls = [];
  const store = createStore({ users: Object.values(userRows), businesses: Object.values(companies) }, { persist: false, useSupabaseEmailOtp: false });
  const sessionAdapter = { async get({ token }) { calls.push(["session", token]); return sessionTokens[token] || null; }, async revoke() {} };
  const identityRepository = identity ? {
    async findUserById(id) { calls.push(["user", id]); return Object.values(userRows).find((user) => user.id === id) || null; },
    async findCompanyById(id) { calls.push(["company", id]); if (companyFailure) throw new Error("lookup unavailable"); return companies[id] || null; },
    async resolveAuthorizedBusiness(userId, businessId) { calls.push(["membership", userId, businessId]); return memberships[`${businessId}:${userId}`] || null; },
  } : null;
  const server = createServer({ store, identityRepository, sessionAdapter: session ? sessionAdapter : null, persist: false, useSupabaseEmailOtp: false });
  return { server, calls };
}

async function invoke(harness, path, token) {
  const handler = harness.server.listeners("request")[0];
  assert.equal(typeof handler, "function");
  const response = responseDouble();
  await handler(requestDouble(path, token), response);
  return { ...(await response.result()), calls: harness.calls };
}

const cases = [
  ["missing Bearer token", "/account/activation?businessId=biz-a", undefined, 401],
  ["invalid token", "/account/activation?businessId=biz-a", "invalid", 401],
  ["expired session", "/account/activation?businessId=biz-a", "expiredToken", 401],
  ["revoked session", "/account/activation?businessId=biz-a", "revokedToken", 401],
  ["inactive user", "/account/activation?businessId=biz-a", "inactiveToken", 401],
  ["missing businessId", "/account/activation", "ownerAToken", 400],
  ["malformed businessId", "/account/activation?businessId=%20%20", "ownerAToken", 400],
  ["unknown company", "/account/activation?businessId=unknown", "ownerAToken", 403],
  ["unauthorized company", "/account/activation?businessId=biz-b", "ownerAToken", 403],
  ["owner access", "/account/activation?businessId=biz-a", "ownerAToken", 200],
  ["active member access", "/account/activation?businessId=biz-a", "memberToken", 200],
  ["suspended member", "/account/activation?businessId=biz-a", "memberToken", 403],
  ["removed member", "/account/activation?businessId=biz-a", "memberToken", 403],
  ["pending member", "/account/activation?businessId=biz-a", "memberToken", 403],
  ["expired membership", "/account/activation?businessId=biz-a", "memberToken", 403],
  ["platform admin without company authority", "/account/activation?businessId=biz-b", "adminToken", 403],
  ["platform admin with valid authority", "/account/activation?businessId=biz-a", "adminToken", 200],
  ["forged owner claim", "/account/activation?businessId=biz-b&ownerUserId=owner-a", "ownerAToken", 403],
  ["forged actor claim", "/account/activation?businessId=biz-b&actorUserId=owner-b", "ownerAToken", 403],
  ["forged administrator claim", "/account/activation?businessId=biz-b&role=admin&isAdmin=true", "ownerAToken", 403],
  ["Company A user requests Company B", "/account/activation?businessId=biz-b", "ownerAToken", 403],
  ["shared owner selects Company A", "/account/activation?businessId=biz-a", "ownerAToken", 200],
  ["shared owner selects Company B", "/account/activation?businessId=biz-b", "ownerBToken", 200],
];

for (const [name, path, token, expected] of cases) {
  test(`socket-free HTTP: ${name}`, async () => {
    const membershipOverrides = name === "suspended member" ? { ...baseMemberships, "biz-a:member": { ...baseMemberships["biz-a:member"], status: "suspended" } } : name === "removed member" ? { ...baseMemberships, "biz-a:member": { ...baseMemberships["biz-a:member"], status: "removed" } } : name === "pending member" ? { ...baseMemberships, "biz-a:member": { ...baseMemberships["biz-a:member"], status: "pending" } } : name === "expired membership" ? { ...baseMemberships, "biz-a:member": { ...baseMemberships["biz-a:member"], status: "active", expiresAt: "2020-01-01T00:00:00Z" } } : baseMemberships;
    const sessionTokens = { ...tokenRows, expiredToken: null, revokedToken: null };
    const result = await invoke(makeHarness({ memberships: membershipOverrides, sessionTokens }), path, token);
    assert.equal(result.status, expected, `${name}: ${JSON.stringify(result.body)}`);
    if (expected === 200) { assert.ok(result.body.activation); assert.equal(result.body.activation.companies.length, 1); assert.equal(result.body.activation.companies[0].businessId, path.includes("biz-b") ? "biz-b" : "biz-a"); }
    else assert.equal(result.body.activation, undefined);
  });
}

test("socket-free HTTP: missing authorization dependencies fail closed", async () => {
  const harness = makeHarness({ identity: false });
  const result = await invoke(harness, "/account/activation?businessId=biz-a", "ownerAToken");
  assert.equal(result.status, 400);
  assert.match(result.body.error, /businessId|authorization/i);
});

test("socket-free HTTP: invalid membership response fails closed", async () => {
  const harness = makeHarness({ memberships: { "biz-a:member": { businessId: "biz-b", userId: "member", status: "active", role: "viewer" } } });
  const result = await invoke(harness, "/account/activation?businessId=biz-a", "memberToken");
  assert.equal(result.status, 403);
});

test("socket-free HTTP: missing session verifier dependency fails closed", async () => {
  const result = await invoke(makeHarness({ session: false }), "/account/activation?businessId=biz-a", "ownerAToken");
  assert.equal(result.status, 400);
});

test("socket-free HTTP: missing authoritative identity repository fails closed", async () => {
  const result = await invoke(makeHarness({ identity: false }), "/account/activation?businessId=biz-a", "ownerAToken");
  assert.equal(result.status, 400);
});

test("socket-free HTTP: authorization lookup failure fails closed", async () => {
  const result = await invoke(makeHarness({ companyFailure: true }), "/account/activation?businessId=biz-a", "ownerAToken");
  assert.equal(result.status, 500);
});

test("socket-free HTTP: successful authorization performs no second session or user lookup", async () => {
  const result = await invoke(makeHarness(), "/account/activation?businessId=biz-a", "ownerAToken");
  assert.equal(result.status, 200);
  assert.deepEqual(result.calls.filter(([kind]) => kind === "session"), [["session", "ownerAToken"]]);
  assert.deepEqual(result.calls.filter(([kind]) => kind === "user"), [["user", "owner-a"]]);
});

