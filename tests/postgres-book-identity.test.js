import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const postgresAccounting = readFileSync(new URL("../apps/api/src/postgres-accounting.js", import.meta.url), "utf8");
const apiIndex = readFileSync(new URL("../apps/api/src/index.js", import.meta.url), "utf8");

test("PostgreSQL book projection requires the persisted bank/cash identity", () => {
  assert.match(postgresAccounting, /resolveBankBookLedger/);
  assert.match(postgresAccounting, /bankAccountId/);
  assert.match(postgresAccounting, /ledger_account_id/);
  assert.match(postgresAccounting, /Bank or cash account ledger identity is missing/);
  assert.doesNotMatch(postgresAccounting, /const accountCode = book === "cash" \? "1120" : "1110"/);
});

test("book projection preserves the authorized business scope", () => {
  assert.match(apiIndex, /const workspace = this\.resolveAccountingWorkspace\(user, options, "read"\);[\s\S]*?getBookEntries\(workspace\.owner, \{ \.\.\.workspace\.options, actorUserId: user\.id, identityRepository \}\)/);
  assert.match(postgresAccounting, /business_id = \$3/);
  assert.match(postgresAccounting, /requireAccount\(client, ownerUserId, bankAccount\.ledger_account_id, companyId\)/);
});

test("bank/cash account identity remains independent from Migration 025 roles", () => {
  assert.match(postgresAccounting, /Bank or cash account type does not match the requested book/);
  assert.match(postgresAccounting, /Bank or cash ledger identity is not an eligible asset account/);
});
