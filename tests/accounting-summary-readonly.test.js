import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const source = fs.readFileSync(new URL("../apps/api/src/postgres-accounting.js", import.meta.url), "utf8");
const summary = source.match(/export async function getAccountingSummary\([\s\S]*?\n}\n\nexport async function getLedgerAccounts/);

test("PostgreSQL accounting summary reads existing ledger state without synchronization writes", () => {
  assert.ok(summary, "accounting summary implementation should be present");
  assert.match(summary[0], /withPostgresClient\(/);
  assert.match(summary[0], /listAccounts\(/);
  assert.match(summary[0], /trialBalance\(/);
  assert.doesNotMatch(summary[0], /ensureDefaultAccounts\(/);
  assert.doesNotMatch(summary[0], /syncInvoices\(/);
  assert.doesNotMatch(summary[0], /syncPurchaseOrders\(/);
  assert.doesNotMatch(summary[0], /withPostgresTransaction\(/);
});
