import assert from "node:assert/strict";
import test from "node:test";
import { withPostgresClient, withPostgresTransaction } from "../apps/api/src/postgres.js";

function poolDouble({ failures = {}, releaseFailure = null } = {}) {
  const calls = [];
  const client = {
    async query(sql) {
      const text = String(sql);
      calls.push({ type: "query", text });
      if (failures[text]) throw failures[text];
      return { rows: [] };
    },
    release(error) {
      calls.push({ type: "release", error });
      if (releaseFailure) throw releaseFailure;
    },
  };
  return { calls, async connect() { return client; } };
}

test("tenant SQL failure discards the client and preserves the operation error", async () => {
  const operationError = new Error("synthetic tenant failure");
  const pool = poolDouble({ failures: { "SELECT tenant_operation": operationError } });
  await assert.rejects(() => withPostgresTransaction((client) => client.query("SELECT tenant_operation"), {
    pool, businessId: "company-a", actorUserId: "user-a", capability: "cap-a",
  }), (error) => error === operationError);
  const release = pool.calls.find((entry) => entry.type === "release");
  assert.equal(release.error, operationError);
  assert.ok(pool.calls.some((entry) => entry.text === "ROLLBACK"));
});

test("COMMIT failure discards the client and is not retried", async () => {
  const commitError = new Error("synthetic commit failure");
  const pool = poolDouble({ failures: { COMMIT: commitError } });
  await assert.rejects(() => withPostgresTransaction(() => {}, { pool, businessId: "company-a", actorUserId: "user-a", capability: "cap-a" }), (error) => error === commitError);
  assert.equal(pool.calls.filter((entry) => entry.text === "COMMIT").length, 1);
  assert.equal(pool.calls.find((entry) => entry.type === "release").error, commitError);
});

test("ROLLBACK failure does not replace the original operation error", async () => {
  const operationError = new Error("synthetic operation failure");
  const rollbackError = new Error("synthetic rollback failure");
  const pool = poolDouble({ failures: { "SELECT tenant_operation": operationError, ROLLBACK: rollbackError } });
  await assert.rejects(() => withPostgresTransaction((client) => client.query("SELECT tenant_operation"), {
    pool, businessId: "company-a", actorUserId: "user-a", capability: "cap-a",
  }), (error) => error === operationError);
  assert.equal(pool.calls.find((entry) => entry.type === "release").error, operationError);
});

test("release failure is surfaced only when there is no prior operation error", async () => {
  const releaseError = new Error("synthetic release failure");
  const pool = poolDouble({ releaseFailure: releaseError });
  await assert.rejects(() => withPostgresClient(() => "ok", { pool }), (error) => error === releaseError);
  const operationError = new Error("synthetic operation failure");
  const failing = poolDouble({ releaseFailure: releaseError });
  await assert.rejects(() => withPostgresClient(() => { throw operationError; }, { pool: failing }), (error) => error === operationError);
});

test("failed transactions are not automatically retried", async () => {
  const operationError = new Error("synthetic financial failure");
  const pool = poolDouble({ failures: { "SELECT tenant_operation": operationError } });
  await assert.rejects(() => withPostgresTransaction((client) => client.query("SELECT tenant_operation"), { pool, businessId: "company-a", actorUserId: "user-a", capability: "cap-a" }));
  assert.equal(pool.calls.filter((entry) => entry.text === "SELECT tenant_operation").length, 1);
});
