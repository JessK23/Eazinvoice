import test from "node:test";
import assert from "node:assert/strict";
import { createLegacyFinancialStoreGuard } from "../apps/api/src/legacy-financial-store-guard.js";

test("acceptance guard rejects prohibited legacy financial operations", () => {
  const store = { listAccountingJournalsForBusiness: () => [], listCustomers: () => [] };
  const guarded = createLegacyFinancialStoreGuard(store, { enabled: true });
  assert.throws(() => guarded.listAccountingJournalsForBusiness("company-a"), /prohibited legacy/);
  assert.deepEqual(guarded.listCustomers(), []);
});

test("guard is disabled for ordinary application operation", () => {
  const store = { createManualAccountingJournal: () => ({ id: "j1" }) };
  const guarded = createLegacyFinancialStoreGuard(store, { enabled: false });
  assert.deepEqual(guarded.createManualAccountingJournal(), { id: "j1" });
});
