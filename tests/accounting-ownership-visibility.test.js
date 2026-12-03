import assert from "node:assert/strict";
import test from "node:test";
import { createApi } from "../apps/api/src/index.js";
import { createStore } from "../apps/api/src/store.js";

function scenario() {
  const store = createStore({}, { persist: false, useSupabaseEmailOtp: false });
  const api = createApi({ store });
  const owner = api.createUser({ name: "Read Owner", email: "read-owner-" + Date.now() + "@example.com" });
  const accountant = api.createUser({ name: "Read Accountant", email: "read-accountant-" + Date.now() + "@example.com" });
  const other = api.createUser({ name: "Other Reader", email: "other-reader-" + Date.now() + "@example.com" });
  const business = api.createBusiness(owner, { name: "Shared Read Business", currency: "INR" });
  const otherBusiness = api.createBusiness(owner, { name: "Other Read Business", currency: "INR" });
  store.createTeamMember({
    ownerUserId: owner.id,
    businessId: business.id,
    email: accountant.email,
    name: accountant.name,
    role: "accountant",
    status: "active",
    acceptedUserId: accountant.id,
  });
  const bank = api.createBankAccount(owner, { businessId: business.id, accountType: "bank", displayName: "Shared Bank" });
  const otherBank = api.createBankAccount(owner, { businessId: otherBusiness.id, accountType: "bank", displayName: "Other Bank" });
  return { store, api, owner, accountant, other, business, otherBusiness, bank, otherBank };
}

test("authorized accountant sees business bank, period, and opening-balance reads", () => {
  const s = scenario();
  s.api.getOrCreateAccountingPeriod(s.owner, { businessId: s.business.id, accountingDate: "2026-10-10" }, { businessId: s.business.id });
  const banks = s.store.listBankAccountsForUser(s.accountant, s.business.id);
  assert.deepEqual(banks.map((entry) => entry.id), [s.bank.id]);
  assert.equal(s.store.listAccountingPeriodsForUser(s.accountant, s.business.id).length, 1);
  assert.equal(s.store.listOpeningBalanceSetsForUser(s.accountant, s.business.id).length, 0);
});

test("owner sees both businesses without mixing same-scope bank records", () => {
  const s = scenario();
  assert.deepEqual(s.api.listBankAccounts(s.owner, { businessId: s.business.id }).map((entry) => entry.id), [s.bank.id]);
  assert.deepEqual(s.api.listBankAccounts(s.owner, { businessId: s.otherBusiness.id }).map((entry) => entry.id), [s.otherBank.id]);
});

test("unauthorized and revoked members fail closed for business financial reads", () => {
  const s = scenario();
  assert.throws(() => s.api.listBankAccounts(s.other, { businessId: s.business.id }), /access denied|business workspace/i);
  const member = s.store.exportState().teamMembers.find((entry) => entry.businessId === s.business.id && entry.acceptedUserId === s.accountant.id);
  s.store.updateTeamMember(member.id, { status: "removed" }, s.owner);
  assert.throws(() => s.api.listBankAccounts(s.accountant, { businessId: s.business.id }), /access denied|business workspace/i);
});

test("legacy bank account identity remains visible through business scope", () => {
  const s = scenario();
  const visible = s.store.listBankAccountsForUser(s.accountant, s.business.id);
  assert.equal(visible[0].ledgerAccountId, s.bank.ledgerAccountId);
  assert.equal(visible[0].businessId, s.business.id);
});
