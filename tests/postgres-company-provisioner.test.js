import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresCompanyProvisioner } from "../apps/api/src/postgres-company-provisioner.js";

function runner(rows, calls) {
  return async (_connection, callback) => callback({
    query: async (sql, values) => {
      calls.push({ sql, values });
      if (/current_database/.test(sql)) return { rows: [{ database_name: "eazinvoice_test", user_name: "eazinvoice_provisioner" }] };
      if (/bootstrap_company/.test(sql)) return { rows: [rows.bootstrap] };
      return { rows: [rows.state] };
    },
  });
}

test("canonical provisioner calls the guarded bootstrap function and verifies active state", async () => {
  const calls = [];
  const provisioner = createPostgresCompanyProvisioner({
    connectionString: "postgresql://isolated",
    expectedDatabaseName: "eazinvoice_test",
    connectionRunner: runner({ bootstrap: { provisioning_id: "prov-a", business_id: "biz-a" }, state: { state: "active" } }, calls),
  });
  const company = await provisioner.provisionCompany({ verifiedActorUserId: "user-a", name: "Company A", idempotencyKey: "company:user-a:retry-1" });
  assert.equal(company.businessId, "biz-a");
  assert.match(calls[1].sql, /eazinvoice_bootstrap_company/);
  assert.equal(calls[2].values[1], "biz-a");
});

test("canonical provisioner rejects incomplete activation", async () => {
  const provisioner = createPostgresCompanyProvisioner({
    connectionString: "postgresql://isolated",
    expectedDatabaseName: "eazinvoice_test",
    connectionRunner: runner({ bootstrap: { provisioning_id: "prov-a", business_id: "biz-a" }, state: { state: "provisioning" } }, []),
  });
  await assert.rejects(() => provisioner.provisionCompany({ verifiedActorUserId: "user-a", name: "Company A", idempotencyKey: "company:user-a:retry-2" }), /active state/);
});

test("canonical provisioner requires an authenticated actor and company name", async () => {
  const provisioner = createPostgresCompanyProvisioner({ connectionString: "postgresql://isolated", expectedDatabaseName: "eazinvoice_test" });
  await assert.rejects(() => provisioner.provisionCompany({ name: "Company A" }), /Verified provisioning actor/);
  await assert.rejects(() => provisioner.provisionCompany({ verifiedActorUserId: "user-a" }), /Company name/);
});

test("provisioner rejects wrong database or role before bootstrap", async () => {
  const calls = [];
  const provisioner = createPostgresCompanyProvisioner({
    connectionString: "postgresql://isolated",
    expectedDatabaseName: "eazinvoice_test",
    connectionRunner: async (_connection, callback) => callback({
      query: async (sql) => {
        calls.push(sql);
        if (/current_database/.test(sql)) return { rows: [{ database_name: "wrong_database", user_name: "eazinvoice_provisioner" }] };
        return { rows: [] };
      },
    }),
  });
  await assert.rejects(() => provisioner.provisionCompany({ verifiedActorUserId: "user-a", name: "Company A", idempotencyKey: "company:user-a:identity-1" }), /approved restricted target/);
  assert.equal(calls.length, 1);
});

test("owner identity cannot replace the verified provisioning actor", async () => {
  const provisioner = createPostgresCompanyProvisioner({ connectionString: "postgresql://isolated", expectedDatabaseName: "eazinvoice_test" });
  await assert.rejects(() => provisioner.provisionCompany({ ownerUserId: "user-a", name: "Company A" }), /Verified provisioning actor/);
  await assert.rejects(() => provisioner.provisionCompany({ verifiedActorUserId: "user-a", ownerUserId: "user-b", name: "Company A" }), /owner must match/);
});
