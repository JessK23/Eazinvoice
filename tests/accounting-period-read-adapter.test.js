import assert from "node:assert/strict";
import test from "node:test";
import { createAccountingPeriodReadAdapter } from "../apps/api/src/accounting-period-read-adapter.js";
import { PERMISSIONS } from "../apps/api/src/authorization-contract.js";

function makeAdapter({ authorization, rows = [] } = {}) {
  const calls = [];
  const adapter = createAccountingPeriodReadAdapter({
    authorizeCompany: async (input) => {
      calls.push({ type: "authorize", input });
      return authorization;
    },
    capabilityBroker: { async issue(input) { calls.push({ type: "capability", input }); return "signed-capability"; } },
    transaction: async (context, operation) => {
      calls.push({ type: "transaction", context });
      return operation({ query: async () => ({ rows }) });
    },
  });
  return { adapter, calls };
}

test("period reads require verified accounting authorization and preserve the selected company", async () => {
  const { adapter, calls } = makeAdapter({
    authorization: { actorUserId: "user-a", businessId: "company-a", permission: PERMISSIONS.ACCOUNTING_READ },
    rows: [{ id: "p1", business_id: "company-a", period_key: "2026-01", status: "open" }],
  });
  const result = await adapter.listPeriods({ sessionToken: "server-session", businessId: "company-a" });
  assert.equal(result[0].businessId, "company-a");
  assert.deepEqual(calls.map((call) => call.type), ["authorize", "capability", "transaction"]);
  assert.deepEqual(calls[0].input, { sessionToken: "server-session", businessId: "company-a", permission: PERMISSIONS.ACCOUNTING_READ });
  assert.deepEqual(calls[2].context.businessId, "company-a");
  assert.equal(calls[2].context.capability, "signed-capability");
});

test("period reads fail closed for missing company or mismatched authorization", async () => {
  const missing = makeAdapter({ authorization: { actorUserId: "user-a", businessId: "company-a", permission: PERMISSIONS.ACCOUNTING_READ } });
  await assert.rejects(() => missing.adapter.listPeriods({ sessionToken: "s" }), /explicit businessId/i);
  const mismatched = makeAdapter({ authorization: { actorUserId: "user-a", businessId: "company-b", permission: PERMISSIONS.ACCOUNTING_READ } });
  await assert.rejects(() => mismatched.adapter.listPeriods({ sessionToken: "s", businessId: "company-a" }), /authorization denied/i);
});

test("period reads reject missing or widened permission evidence", async () => {
  for (const authorization of [
    null,
    { actorUserId: "user-a", businessId: "company-a", permission: PERMISSIONS.READ },
    { actorUserId: "user-a", businessId: "company-a" },
  ]) {
    const { adapter } = makeAdapter({ authorization });
    await assert.rejects(() => adapter.listPeriods({ sessionToken: "s", businessId: "company-a" }), /authorization denied/i);
  }
});
