import test from "node:test";
import assert from "node:assert/strict";
import { verifyDisposableDatabaseMarker } from "../apps/api/src/e2e-bootstrap-guards.js";

test("database marker accepts the current disposable database", async () => {
  await assert.doesNotReject(() => verifyDisposableDatabaseMarker(async () => ({ rowCount: 1, rows: [{ marker: "run-a" }] }), "run-a"));
});

for (const [name, query, expected] of [
  ["missing marker", async () => ({ rowCount: 0, rows: [] }), "run-a"],
  ["incorrect marker", async () => ({ rowCount: 1, rows: [{ marker: "run-b" }] }), "run-a"],
  ["query failure", async () => { throw new Error("connection unavailable"); }, "run-a"],
]) {
  test(`database marker rejects ${name}`, async () => {
    await assert.rejects(() => verifyDisposableDatabaseMarker(query, expected));
  });
}

test("database marker rejects a missing expected value", async () => {
  await assert.rejects(() => verifyDisposableDatabaseMarker(async () => ({ rowCount: 1, rows: [{ marker: "run-a" }] }), ""));
});
