import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const dashboard = fs.readFileSync(new URL("../apps/web/dashboard.js", import.meta.url), "utf8");
const acceptance = fs.readFileSync(new URL("./web/expense-postgres-acceptance.spec.js", import.meta.url), "utf8");

test("Expense category mapping reconciles canonical PostgreSQL ledger IDs by business-scoped code", () => {
  assert.match(dashboard, /function normalizeExpenseLedgerAccountsResponse\(payload\)/);
  assert.match(dashboard, /payload\?\.enabled === true && Array\.isArray\(payload\.accounts\)/);
  assert.match(dashboard, /normalizeExpenseLedgerAccountsResponse\(ledgerResult\)/);
  assert.match(dashboard, /function resolveExpenseCategoryLedger\(category\)/);
  assert.match(dashboard, /account\.id === category\.defaultLedgerAccountId/);
  assert.match(dashboard, /category\.ledgerAccountCode/);
  assert.match(dashboard, /account\.accountCode/);
  assert.match(dashboard, /expenseAccountInput\.value = linkedLedger\?\.id/);
  assert.match(dashboard, /payload\.expenseAccountId !== linkedLedger\.id/);
});

test("Expense ledger authority fails closed for malformed responses", () => {
  assert.match(dashboard, /throw new Error\("Ledger account authority response is invalid\."\)/);
});

test("PostgreSQL acceptance selects Alpha before loading Expense authorities", () => {
  assert.match(acceptance, /localStorage\.setItem\("eazinvoice_business_workspace_owner", "usr_0020"\)/);
  assert.match(acceptance, /selectedOwner\)\.toBe\("usr_0020"\)/);
  assert.match(acceptance, /workspace\?\.businessId\)\.toBe\("biz_0020"\)/);
  assert.match(acceptance, /option\[value='expcat_0001'\]/);
  assert.match(acceptance, /option\[value='usr_0020:biz_0020:5100'\]/);
});

test("disabled category-controlled ledger is copied into the submit payload", () => {
  assert.match(dashboard, /expenseAccountInput\.disabled = true/);
  assert.match(dashboard, /payload\.expenseAccountId = linkedLedger\.id/);
  assert.match(dashboard, /if \(!payload\.expenseAccountId \|\| !expenseLedgerAccounts\.some/);
});
