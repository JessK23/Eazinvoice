import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresIdentityRepository } from "../apps/api/src/postgres-identity-repository.js";

function harness(rows = []) {
  const calls = [];
  const tx = [];
  const repo = createPostgresIdentityRepository({
    query: async (sql, values) => { calls.push({ sql, values }); return { rows }; },
    begin: async () => tx.push("begin"),
    commit: async () => tx.push("commit"),
    rollback: async () => tx.push("rollback"),
    setBusinessContext: async (id) => tx.push(`context:${id}`),
  });
  return { repo, calls, tx };
}

test("identity repository resolves only active authorized membership", async () => {
  const { repo, calls } = harness([{ id: "biz-a", status: "active", role: "owner", membership_status: "active" }]);
  const business = await repo.resolveAuthorizedBusiness("user-a", "biz-a");
  assert.equal(business.id, "biz-a");
  assert.deepEqual(calls[0].values, ["user-a", "biz-a"]);
  assert.match(calls[0].sql, /tm\.accepted_user_id = \$1/);
  assert.match(calls[0].sql, /tm\.business_id = \$2/);
});

test("authorized transaction establishes context only after membership resolution", async () => {
  const { repo, tx } = harness([{ id: "biz-a", status: "active" }]);
  const result = await repo.withAuthorizedBusiness("user-a", "biz-a", (business) => business.id);
  assert.equal(result, "biz-a");
  assert.deepEqual(tx, ["begin", "context:biz-a", "commit"]);
});

test("unauthorized business rolls back before context is established", async () => {
  const { repo, tx } = harness([]);
  await assert.rejects(() => repo.withAuthorizedBusiness("user-a", "biz-b", () => "must-not-run"), /Authorized company context/);
  assert.deepEqual(tx, ["begin", "rollback"]);
});
