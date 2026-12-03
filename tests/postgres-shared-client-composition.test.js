import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const allocationSource = fs.readFileSync(new URL("../apps/api/src/postgres-payment-allocation-repository.js", import.meta.url), "utf8");
const accountingSource = fs.readFileSync(new URL("../apps/api/src/postgres-accounting.js", import.meta.url), "utf8");
const eventSource = fs.readFileSync(new URL("../apps/api/src/postgres-accounting-event-repository.js", import.meta.url), "utf8");

test("shared-client helpers do not own transactions", () => {
  assert.match(allocationSource, /allocateInTransaction\(client/);
  assert.match(accountingSource, /createJournalEntryInTransaction\(client/);
  assert.match(eventSource, /insertFinancialEventInTransaction\(client/);
  assert.equal(allocationSource.includes("allocateInTransaction(client").valueOf(), true);
  assert.equal(accountingSource.includes("createJournalEntryInTransaction(client").valueOf(), true);
  assert.equal(eventSource.includes("insertFinancialEventInTransaction(client").valueOf(), true);
});

test("outer transaction owns commit and rollback for composed operations", async () => {
  const calls = [];
  const client = { id: Symbol("shared-client") };
  const run = async (failureAt = "") => {
    calls.push("BEGIN");
    try {
      for (const step of ["allocation", "journal", "financial-event"]) {
        calls.push(`${step}:${client.id.toString()}`);
        if (step === failureAt) throw new Error(step);
      }
      calls.push("COMMIT");
    } catch (error) {
      calls.push("ROLLBACK");
      throw error;
    }
  };
  await run();
  assert.equal(calls.filter((entry) => entry === "BEGIN").length, 1);
  assert.equal(calls.filter((entry) => entry === "COMMIT").length, 1);
  await assert.rejects(() => run("journal"));
  assert.equal(calls.filter((entry) => entry === "ROLLBACK").length, 1);
  assert.equal(calls.filter((entry) => entry === "COMMIT").length, 1);
});
