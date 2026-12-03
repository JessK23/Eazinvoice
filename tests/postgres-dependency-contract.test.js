import assert from "node:assert/strict";
import test from "node:test";
import { assertConnectionIdentity, assertDependencySetHas, assertPoolContract, createPostgresDependencySet } from "../apps/api/src/postgres-dependency-contract.js";

test("specialized PostgreSQL dependencies are retained without substitution", () => {
  const globalState = {};
  const tenantRuntime = {};
  const set = createPostgresDependencySet({ globalState, tenantRuntime });
  assert.equal(set.globalState, globalState);
  assert.equal(set.tenantRuntime, tenantRuntime);
  assert.equal(assertDependencySetHas(set, "globalState"), globalState);
});

test("missing required dependency fails closed", () => {
  assert.throws(() => assertDependencySetHas({}, "tenantRuntime"), /Missing PostgreSQL dependency/);
});

test("specialized pools cannot be silently reused", () => {
  const shared = {};
  assert.throws(() => createPostgresDependencySet({ globalState: shared, tenantRuntime: shared }), /must remain distinct/);
  assert.throws(() => createPostgresDependencySet({ startupRead: shared, tenantRuntime: shared }), /must remain distinct/);
  assert.throws(() => createPostgresDependencySet({ globalState: shared, startupRead: shared }), /must remain distinct/);
  assert.throws(() => createPostgresDependencySet({ kycWriter: shared, tenantRuntime: shared }), /must remain distinct/);
});

test("optional unresolved boundaries are not invented", () => {
  const set = createPostgresDependencySet({ schemaReadiness: { query() {} } });
  assert.deepEqual(Object.keys(set), ["schemaReadiness"]);
});

test("pool and identity contracts fail closed", () => {
  assert.throws(() => assertPoolContract({ query() {} }, "tenant runtime"), /query\(\).*connect/);
  assert.throws(() => assertConnectionIdentity({ database_name: "db", user_name: "role", is_superuser: true }), /superuser/);
  assert.throws(() => assertConnectionIdentity({ database_name: "db", user_name: "role", bypass_rls: true }), /BYPASSRLS/);
  assert.throws(() => assertConnectionIdentity({ database_name: "wrong", user_name: "role" }, { database: "expected" }), /database identity/);
  assert.doesNotThrow(() => assertConnectionIdentity({ database_name: "db", user_name: "role", is_superuser: false, bypass_rls: false }, { database: "db", role: "role" }));
});
