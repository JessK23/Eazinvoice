import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresBusinessSettingsRepository } from "../apps/api/src/postgres-business-settings-repository.js";

test("business settings repository scopes reads by canonical business and owner", async () => {
  const calls = [];
  const repository = createPostgresBusinessSettingsRepository({
    query: async (sql, values) => { calls.push({ sql, values }); return { rows: [{ id: "settings-a", business_id: "biz-a", record: { paymentSettings: { paymentLinkEnabled: true } } }] }; },
  });
  const result = await repository.getByBusinessId("biz-a", "user-a");
  assert.equal(result.id, "settings-a");
  assert.deepEqual(calls[0].values, ["biz-a", "user-a"]);
  assert.match(calls[0].sql, /where business_id = \$1/);
});

test("business settings repository does not query without a caller-supplied business value", async () => {
  let queried = false;
  const repository = createPostgresBusinessSettingsRepository({ query: async () => { queried = true; return { rows: [] }; } });
  await assert.rejects(() => repository.getByBusinessId("", "user-a"), /Business ID is required/);
  assert.equal(queried, false);
});

test("business settings repository updates only the selected business record", async () => {
  const calls = [];
  const repository = createPostgresBusinessSettingsRepository({
    query: async (sql, values) => { calls.push({ sql, values }); return { rows: [{ id: "settings-a", record: { paymentSettings: { paymentLinkEnabled: true } } }] }; },
  });
  await repository.updateByBusinessId("biz-a", "user-a", { paymentSettings: { paymentLinkEnabled: true } });
  assert.match(calls[0].sql, /on conflict \(id\) do update/);
  assert.equal(calls[0].values[0], "biz-a");
});
