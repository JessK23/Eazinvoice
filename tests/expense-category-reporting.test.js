import assert from "node:assert/strict";
import test from "node:test";
import { createApi } from "../apps/api/src/index.js";
import { createStore } from "../apps/api/src/store.js";

function scenario() {
  const store = createStore({}, { persist: false, useSupabaseEmailOtp: false });
  const api = createApi({ store });
  const user = api.createUser({ name: "Category Owner", email: `category-${Date.now()}-${Math.random()}@example.com` });
  const business = api.createBusiness(user, { name: "Category Business", currency: "INR" });
  const bank = api.createBankAccount(user, { businessId: business.id, accountType: "bank", currency: "INR", openingBalance: 10000, displayName: "Operating Bank" });
  const ledger = store.listLedgerAccountsForBusiness(business.id).find((account) => account.accountCode === "5100");
  return { store, api, user, business, bank, ledger };
}

function expenseInput(s, overrides = {}) {
  return {
    businessId: s.business.id,
    bankAccountId: s.bank.id,
    expenseDate: "2026-10-10",
    payeeName: "Category supplier",
    description: "Category test",
    amount: 125,
    currency: "INR",
    idempotencyKey: `category-expense-${Date.now()}-${Math.random()}`,
    ...overrides,
  };
}

test("creates business-owned categories and uses the exact mapped ledger for posting", async () => {
  const s = scenario();
  const category = await s.api.createExpenseCategory(s.user, {
    businessId: s.business.id,
    name: "Office supplies",
    defaultLedgerAccountId: s.ledger.id,
  });
  assert.equal(category.defaultLedgerAccountId, s.ledger.id);
  const result = await s.api.createExpense(s.user, expenseInput(s, { categoryId: category.id }));
  assert.equal(result.expense.categoryId, category.id);
  assert.equal(result.expense.expenseAccountId, s.ledger.id);
});

test("rejects duplicate, inactive and conflicting category mappings", async () => {
  const s = scenario();
  const category = await s.api.createExpenseCategory(s.user, { businessId: s.business.id, name: "Travel", defaultLedgerAccountId: s.ledger.id });
  assert.throws(() => s.api.createExpenseCategory(s.user, { businessId: s.business.id, name: " travel ", defaultLedgerAccountId: s.ledger.id }));
  await s.api.updateExpenseCategory(category.id, s.user, { businessId: s.business.id, status: "inactive" });
  assert.throws(() => s.api.createExpense(s.user, expenseInput(s, { categoryId: category.id })));
  const active = await s.api.createExpenseCategory(s.user, { businessId: s.business.id, name: "Meals", defaultLedgerAccountId: s.ledger.id });
  assert.throws(() => s.api.createExpense(s.user, expenseInput(s, { categoryId: active.id, expenseAccountId: "wrong-ledger" })));
});

test("isolates categories by business and reports direct Expenses without duplicating journal totals", async () => {
  const s = scenario();
  const other = s.api.createBusiness(s.user, { name: "Other Category Business", currency: "INR" });
  const category = await s.api.createExpenseCategory(s.user, { businessId: s.business.id, name: "Utilities", defaultLedgerAccountId: s.ledger.id });
  const otherCategories = s.store.listExpenseCategoriesForBusiness(other.id);
  assert.equal(otherCategories.length, 0);
  await s.api.createExpense(s.user, expenseInput(s, { categoryId: category.id, amount: 125 }));
  const report = s.api.getFinancialReport(s.user, "expense-summary", { businessId: s.business.id, from: "2026-10-01", to: "2026-10-31" });
  const row = report.rows.find((entry) => entry.expenseCategory === "Utilities");
  assert.equal(row.directExpenseAmount, 125);
  assert.equal(report.directExpenseTotals.count, 1);
  assert.equal(report.netExpenses, 125);
  const profitLoss = s.api.getFinancialReport(s.user, "profit-loss", { businessId: s.business.id, from: "2026-10-01", to: "2026-10-31" });
  assert.equal(profitLoss.expenses, 125);
});

test("exposes canonical ledger metadata when a category retains its legacy ledger identity", () => {
  const s = scenario();
  const state = s.store.exportState();
  state.expenseCategories.push({
    id: "expcat-legacy-mapping",
    businessId: s.business.id,
    ownerUserId: s.user.id,
    name: "Office Supplies",
    status: "active",
    defaultLedgerAccountId: `${s.user.id}:${s.business.id}:${s.ledger.accountCode}`,
  });

  const rehydrated = createStore(state, { persist: false, useSupabaseEmailOtp: false });
  const category = rehydrated.listExpenseCategoriesForBusiness(s.business.id)
    .find((entry) => entry.id === "expcat-legacy-mapping");

  assert.equal(category.ledgerAccountCode, "5100");
  assert.equal(category.ledgerAccountName, s.ledger.accountName);
});
