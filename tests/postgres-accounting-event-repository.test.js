import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresAccountingEventRepository } from "../apps/api/src/postgres-accounting-event-repository.js";

function harness(rows = []) {
  const calls = [];
  const repository = createPostgresAccountingEventRepository({
    query: async (sql, values) => { calls.push({ sql, values }); return { rows }; },
    withBusinessContext: async (businessId, callback) => callback(businessId),
  });
  return { repository, calls };
}

test("accounting event repository records idempotent company-scoped events", async () => {
  const { repository, calls } = harness([{ id: "evt-a", business_id: "biz-a" }]);
  const event = await repository.recordEvent({
    id: "evt-a", businessId: "biz-a", eventType: "invoice_issued", sourceType: "invoice", sourceId: "inv-a", idempotencyKey: "invoice:inv-a",
  });
  assert.equal(event.business_id, "biz-a");
  assert.match(calls[0].sql, /on conflict \(business_id, idempotency_key\)/i);
  assert.equal(calls[0].values[1], "biz-a");
});

test("accounting event repository orders and paginates within the authorized company", async () => {
  const { repository, calls } = harness([{ id: "evt-a", business_id: "biz-a" }]);
  await repository.listEvents({ businessId: "biz-a", eventType: "invoice_issued", limit: 10, offset: 20 });
  assert.match(calls[0].sql, /order by event_timestamp asc, id asc/i);
  assert.deepEqual(calls[0].values, ["biz-a", "invoice_issued", 10, 20]);
});

test("accounting event repository rejects missing company context before querying", async () => {
  const { repository, calls } = harness();
  await assert.rejects(() => repository.listEvents({}), /Business ID is required/);
  assert.equal(calls.length, 0);
});
