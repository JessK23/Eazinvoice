import test from "node:test";
import assert from "node:assert/strict";
import { provisionKyc4bCoreFixture } from "../scripts/lib/kyc-4b-core-fixture-provisioner.mjs";

test("core fixture provisions concrete user, two businesses, membership and subscription", async () => {
  const queries = []; const schema = { eazinvoice_users: ["id", "email", "name", "subscriber_type", "account_status", "email_verified", "record"], eazinvoice_businesses: ["id", "owner_user_id", "legacy_owner_user_id", "name", "legal_name", "status", "record"], eazinvoice_team_members: ["id", "owner_user_id", "company_id", "email", "name", "role", "status", "accepted_user_id", "record"], eazinvoice_subscriptions: ["id", "user_id", "business_id", "plan", "status", "amount", "monthly_amount", "annual_amount", "billing_cycle", "record"] };
  const fixture = await provisionKyc4bCoreFixture({ runId: "r19", query: async (sql, values) => { queries.push({ sql, values }); if (sql.startsWith("select column_name")) return { rows: schema[values[0]].map((column_name) => ({ column_name })) }; return { rows: [] }; } });
  assert.equal(fixture.businessId, "kyc4b_r19_business"); assert.equal(fixture.otherBusinessId, "kyc4b_r19_other"); assert.equal(queries.filter((entry) => entry.sql.startsWith("insert into")).length, 5); await fixture.cleanup();
  assert.equal(queries.filter((entry) => entry.sql.startsWith("delete from")).length, 4);
});

test("core fixture rejects invalid run IDs and missing schema", async () => {
  await assert.rejects(() => provisionKyc4bCoreFixture({ query: async () => ({ rows: [] }), runId: "bad run" }), /Invalid/);
  await assert.rejects(() => provisionKyc4bCoreFixture({ query: async () => ({ rows: [] }), runId: "r19" }), /No compatible/);
});
