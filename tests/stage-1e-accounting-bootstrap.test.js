import test from "node:test";
import assert from "node:assert/strict";
import { createRoleSessionFactory, createStage1eAccountingDependencies } from "../scripts/stage-1e-accounting-bootstrap.mjs";
import { validateStage1eTarget } from "../scripts/stage-1e-accounting-acceptance.mjs";
import { validateStage1eCoverage, STAGE_1E_ROUTE_COVERAGE } from "../scripts/stage-1e-accounting-contract.mjs";
import { validateStage1eFixtureContract } from "../scripts/stage-1e-accounting-verification.mjs";
import fs from "node:fs";

const target = { owned: true, host: "127.0.0.1", port: 55432, database: "eazinvoice_stage1e_abc123", runId: "run-abc123" };

test("role session factory requires explicit owned target and credentials", () => {
  assert.throws(() => createRoleSessionFactory({ target: { ...target, owned: false }, role: "tenant", password: "x", Pool: class {} }), /owned/);
  assert.throws(() => createRoleSessionFactory({ target, role: "", password: "x", Pool: class {} }), /Role/);
});

test("role session factory creates independent sessions without ambient fallback", async () => {
  const pools = [];
  class FakePool {
    constructor(options) { this.options = options; pools.push(this); }
    async connect() { return { query: async () => ({ rows: [] }), release() {} }; }
    async end() {}
  }
  const factory = createRoleSessionFactory({ target, role: "tenant", password: "secret", businessId: "b1", Pool: FakePool });
  const a = await factory(); const b = await factory();
  assert.notEqual(a, b);
  assert.equal(pools.length, 2);
  assert.match(pools[0].options.connectionString, /127\.0\.0\.1:55432/);
  await a.close(); await b.close();
});

test("accounting dependencies resolve the provisioned target lazily", async () => {
  let current;
  const pools = [];
  class FakePool {
    constructor(options) { this.options = options; pools.push(this); }
    async connect() { return { query: async () => ({ rows: [] }), release() {} }; }
    async end() {}
  }
  const deps = createStage1eAccountingDependencies({ targetResolver: () => current, Pool: FakePool });
  current = { ...target, setupUser: "setup", setupPassword: "s", runtimeUser: "runtime", runtimePassword: "r", globalStateUser: "global", globalStatePassword: "g" };
  const query = await deps.createQuery(current);
  assert.equal(pools.length, 1);
  assert.match(pools[0].options.connectionString, /127\.0\.0\.1:55432/);
  await query.close();
});

test("launcher target contract rejects noncanonical identity", () => {
  assert.throws(() => validateStage1eTarget({ ...target, runId: "abc123" }), /canonical/);
  assert.throws(() => validateStage1eTarget({ ...target, database: "eazinvoice" }), /disposable/);
});

test("Stage 1E coverage fails closed when a route or fixture is missing", () => {
  assert.throws(() => validateStage1eCoverage({ routes: [], fixture: {} }), /coverage incomplete/);
  const routes = STAGE_1E_ROUTE_COVERAGE.map(([method, path]) => ({ method, path }));
  const fixture = Object.fromEntries(["userA", "userB", "companyA", "companyB", "membershipA", "membershipB", "periodA", "periodB", "accountsA", "accountsB", "openingBalanceA", "openingBalanceB", "journalA", "journalB", "financialEventA", "financialEventB", "reversalCandidateA", "reconciliationA"].map((key) => [key, `${key}-fixture`]));
  assert.deepEqual(validateStage1eCoverage({ routes, fixture }), { routes: 8, fixtures: 18 });
});

test("Stage 1E uses the router's registered trial-balance endpoint", () => {
  assert.ok(STAGE_1E_ROUTE_COVERAGE.some(([method, path]) => method === "GET" && path === "/accounting/trial-balance"));
  assert.equal(STAGE_1E_ROUTE_COVERAGE.some(([, path]) => path === "/reports/trial-balance"), false);
});

function validFixture() {
  const fixture = { runId: "run-abc123", ownedFixturePrefix: "stage1e:abc123:", userA: { id: "ua" }, userB: { id: "ub" }, companyA: { businessId: "ca" }, companyB: { businessId: "cb" }, membershipA: { id: "ma" }, membershipB: { id: "mb" }, subscriptionA: { id: "sa" }, subscriptionB: { id: "sb" }, periodA: { id: "pa" }, periodB: { id: "pb" }, accountsA: ["aa1", "aa2"], accountsB: ["ab1", "ab2"], openingBalanceA: { id: "oba" }, openingBalanceB: { id: "obb" }, journalA: { id: "ja", businessId: "ca", lineIds: ["ja:1", "ja:2"] }, journalB: { id: "jb", businessId: "cb", lineIds: ["jb:1", "jb:2"] }, financialEventA: { id: "ea", journalId: "ja" }, financialEventB: { id: "eb", journalId: "jb" }, reversalCandidateA: { id: "ja", reversalId: "ra" }, reconciliationA: { id: "reca" } };
  return fixture;
}

test("Stage 1E fixture contract accepts complete distinct company references", () => {
  assert.equal(validateStage1eFixtureContract(validFixture()).valid, true);
});

test("Stage 1E fixture contract rejects missing, shared, malformed and cross-owned references", () => {
  assert.throws(() => validateStage1eFixtureContract({ ...validFixture(), journalA: undefined }), /journalA/);
  assert.throws(() => validateStage1eFixtureContract({ ...validFixture(), companyB: { businessId: "ca" } }), /distinct/);
  assert.throws(() => validateStage1eFixtureContract({ ...validFixture(), runId: "abc123" }), /canonical/);
  assert.throws(() => validateStage1eFixtureContract({ ...validFixture(), ownedFixturePrefix: "stage1e:other:" }), /ownership/);
  assert.throws(() => validateStage1eFixtureContract({ ...validFixture(), journalA: { id: "ja", businessId: "cb", lineIds: ["1", "2"] } }), /ownership/);
});

test("Stage 1E PowerShell launcher is fail-closed before Node execution", () => {
  const script = fs.readFileSync(new URL("../scripts/stage-1e-accounting-acceptance.ps1", import.meta.url), "utf8");
  assert.match(script, /STAGE_1E_RUNTIME_AUTHORIZATION/);
  assert.match(script, /DATABASE_URL/);
  assert.match(script, /EAZINVOICE_SESSION_DATABASE_URL/);
  assert.match(script, /bootstrap.*inside the repository/i);
  assert.match(script, /Test-Path -LiteralPath/);
  assert.match(script, /Get-Command node/);
});
