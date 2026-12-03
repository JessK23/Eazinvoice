import assert from "node:assert/strict";
import test from "node:test";
import { FREE_VERIFICATION_LIMITS, PLAN_CATALOG, listPlans } from "../apps/api/src/plans.js";

test("approved subscription prices and annual savings are canonical", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(PLAN_CATALOG).map(([key, plan]) => [key, [plan.monthlyAmount, plan.annualAmount, plan.annualSavings]])),
    { free: [0, 0, 0], standard: [199, 2149, 239], pro: [499, 5389, 599], business: [999, 10789, 1199] },
  );
});

test("team seats are explicit and company-scoped", () => {
  assert.equal(PLAN_CATALOG.free.additionalTeamMembers, 0);
  assert.equal(PLAN_CATALOG.standard.additionalTeamMembers, 0);
  assert.equal(PLAN_CATALOG.pro.additionalTeamMembers, 2);
  assert.equal(PLAN_CATALOG.business.additionalTeamMembers, 4);
  assert.equal(PLAN_CATALOG.pro.features.teamAccess, true);
});

test("free verification limits remain separate from ordinary plan limits", () => {
  assert.deepEqual(FREE_VERIFICATION_LIMITS.preVerification, { finalizedInvoicesTotal: 5, activeCustomers: 3, finalizedPurchaseOrdersTotal: 3 });
  assert.deepEqual(FREE_VERIFICATION_LIMITS.verified, { finalizedInvoicesPerMonth: 25, activeCustomers: 100, finalizedPurchaseOrdersPerMonth: 25 });
});

test("public plan listing exposes the same canonical pricing metadata", () => {
  const plans = Object.fromEntries(listPlans().map((plan) => [plan.plan, plan]));
  assert.equal(plans.standard.annualAmount, PLAN_CATALOG.standard.annualAmount);
  assert.equal(plans.pro.additionalTeamMembers, 2);
  assert.equal(plans.business.additionalTeamMembers, 4);
});
