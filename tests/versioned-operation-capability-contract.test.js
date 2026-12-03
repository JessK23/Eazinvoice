import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createVersionedCapabilityRequester, OPERATION_PERMISSION } from "../apps/api/src/postgres-capability-broker.js";
import { createServer } from "../apps/api/src/server.js";

const sql = fs.readFileSync(new URL("../database/migrations/046_versioned_operation_capabilities_candidate.sql", import.meta.url), "utf8");
const rlsSql = fs.readFileSync(new URL("../database/migrations/047_versioned_capability_accounting_period_rls_candidate.sql", import.meta.url), "utf8");
const updateSql = fs.readFileSync(new URL("../database/migrations/049_accounting_period_update_candidate.sql", import.meta.url), "utf8");

test("candidate capability migration is versioned and operation-bound", () => {
  assert.match(sql, /v1\|.*p_operation/);
  assert.match(sql, /accounting-period:read/);
  assert.match(sql, /accounting-period:create/);
  assert.match(sql, /accounting-period:status/);
  assert.doesNotMatch(sql, /accounting-period:delete/);
  assert.match(sql, /p_required_operation/);
  assert.match(sql, /array_length\(v_parts, 1\) <> 7/);
  assert.match(sql, /app\.authz_capability/);
  assert.doesNotMatch(sql, /app\.rls_bypass/);
});

test("candidate issuer is broker-only and bounded", () => {
  assert.match(sql, /current_user <> 'eazinvoice_tenant_broker'/);
  assert.match(sql, /interval '10 minutes'/);
  assert.match(sql, /REVOKE ALL ON FUNCTION.*tenant_capability_issue_v1|REVOKE ALL ON FUNCTION public\.eazinvoice_issue_tenant_capability_v1/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.eazinvoice_issue_tenant_capability_v1.*eazinvoice_tenant_broker/);
  assert.match(sql, /to_regprocedure/);
  assert.match(sql, /length\(p_user_id\) > 255/);
  assert.match(sql, /length\(v_token\) > 1100/);
});

test("operation permissions are explicit and resolver-owned", async () => {
  assert.deepEqual(OPERATION_PERMISSION, {
    "accounting-period:read": "accounting:read",
    "accounting-period:create": "accounting:write",
    "accounting-period:status": "accounting:write",
    "accounting-period:update": "accounting:write",
  });
  let seen;
  const requester = createVersionedCapabilityRequester({
    authorizeCompany: async (input) => { seen = input; return { actorUserId: "u1", businessId: "b1", permission: input.permission, role: "accountant" }; },
    pool: { query: async (_sql, params) => ({ rows: [{ capability: `capability-for-${params[3]}` }] }) },
  });
  const result = await requester.request({ sessionToken: "session", businessId: "b1", operation: "accounting-period:create", expiresAt: new Date(Date.now() + 60_000) });
  assert.equal(seen.permission, "accounting:write");
  assert.equal(result, "capability-for-accounting-period:create");
  await assert.rejects(() => requester.request({ businessId: "b1", operation: "unsupported", expiresAt: new Date(Date.now() + 60_000) }));
});

test("versioned requester rejects forged authority fields and malformed resolver results", async () => {
  const pool = { query: async () => ({ rows: [{ capability: "secret-capability" }] }) };
  const requester = createVersionedCapabilityRequester({ authorizeCompany: async () => ({ actorUserId: "u1", businessId: "b1", permission: "accounting:write", role: "accountant" }), pool });
  const expiry = new Date(Date.now() + 60_000);
  await assert.rejects(() => requester.request({ sessionToken: "s", businessId: "b1", operation: "accounting-period:create", expiresAt: expiry, actorUserId: "forged" }));
  await assert.rejects(() => requester.request({ sessionToken: "s", businessId: "b1", operation: "accounting-period:create", expiresAt: expiry, authorization: { actorUserId: "forged" } }));
  const malformed = createVersionedCapabilityRequester({ authorizeCompany: async () => ({ actorUserId: "u1", businessId: "other", permission: "accounting:write", role: "accountant" }), pool });
  await assert.rejects(() => malformed.request({ sessionToken: "s", businessId: "b1", operation: "accounting-period:create", expiresAt: expiry }));
});

test("server composition keeps versioned requester disabled and inert by default", () => {
  let constructed = false;
  const server = createServer({
    store: { getUserById: () => null },
    onVersionedCapabilityRequesterConstructed: () => { constructed = true; },
  });
  assert.equal(constructed, false);
  assert.equal(Object.prototype.hasOwnProperty.call(server, "eazinvoiceVersionedCapabilityRequester"), false);
  assert.equal(typeof server.eazinvoiceApi, "object");
  server.close();
});

test("explicit versioned composition fails closed without trusted resolver and broker pool", () => {
  assert.throws(() => createServer({ enableVersionedCapabilityRequester: true }), /trusted authorization resolver|trusted PostgreSQL capability broker pool/);
});

test("legacy capability validator and migration manifest remain untouched", () => {
  assert.doesNotMatch(sql, /CREATE OR REPLACE FUNCTION public\.eazinvoice_tenant_capability_valid_for_business\(/);
  assert.match(sql, /046_versioned_operation_capabilities_candidate/);
});

test("accounting-period RLS candidate binds each write to its operation", () => {
  assert.match(rlsSql, /eazinvoice_tenant_capability_valid_for_operation\(business_id, 'accounting-period:read'\)/);
  assert.match(rlsSql, /eazinvoice_tenant_capability_valid_for_operation\(business_id, 'accounting-period:create'\)/);
  assert.match(rlsSql, /eazinvoice_tenant_capability_valid_for_operation\(business_id, 'accounting-period:status'\)/);
  assert.match(rlsSql, /FOR INSERT TO eazinvoice_tenant_runtime/);
  assert.match(rlsSql, /FOR UPDATE TO eazinvoice_tenant_runtime/);
  assert.match(rlsSql, /FORCE ROW LEVEL SECURITY/);
  assert.doesNotMatch(rlsSql, /accounting-period:delete/);
});

test("RLS candidate preserves legacy compatibility without granting versioned delete", () => {
  assert.match(rlsSql, /eazinvoice_tenant_capability_valid_for_business\(business_id\)/);
  assert.match(rlsSql, /FOR DELETE TO eazinvoice_tenant_runtime/);
  assert.match(rlsSql, /047_versioned_capability_accounting_period_rls_candidate/);
  assert.doesNotMatch(rlsSql, /app\.rls_bypass/);
});

test("restricted write candidate requires operation-specific functions and removes tenant direct DML", () => {
  const writeSql = fs.readFileSync(new URL("../database/migrations/048_restricted_accounting_period_writes_candidate.sql", import.meta.url), "utf8");
  assert.match(writeSql, /eazinvoice_accounting_writer NOLOGIN/);
  assert.match(writeSql, /eazinvoice_create_accounting_period_v1/);
  assert.match(writeSql, /eazinvoice_transition_accounting_period_v1/);
  assert.match(writeSql, /accounting-period:create/);
  assert.match(writeSql, /accounting-period:status/);
  assert.match(writeSql, /soft_close/);
  assert.match(writeSql, /soft_closed/);
  assert.match(writeSql, /WHEN 'close' THEN 'closed'/);
  assert.match(writeSql, /WHEN 'reopen' THEN 'open'/);
  assert.doesNotMatch(writeSql, /WHEN 'lock' THEN 'locked'/);
  assert.match(writeSql, /REVOKE INSERT, UPDATE, DELETE, TRUNCATE/);
  assert.match(writeSql, /eazinvoice_accounting_period_history_writer_status/);
  assert.match(writeSql, /SECURITY DEFINER SET search_path = pg_catalog/);
  assert.doesNotMatch(writeSql, /accounting-period:delete/);
});

test("update candidate is additive, open-only, idempotent for create, and fail-closed for closed reopen", () => {
  assert.match(updateSql, /accounting-period:update/);
  assert.match(updateSql, /eazinvoice_update_accounting_period_v1/);
  assert.match(updateSql, /eazinvoice_accounting_periods_writer_update/);
  assert.match(updateSql, /only open accounting periods may be edited/);
  assert.match(updateSql, /IS DISTINCT FROM/);
  assert.match(updateSql, /accounting period already exists with different values/);
  assert.match(updateSql, /previous_status,next_status,actor_user_id/);
  assert.match(updateSql, /v_previous = 'closed' AND v_next = 'open'/);
  assert.doesNotMatch(updateSql, /WHEN 'lock' THEN 'locked'/);
  assert.doesNotMatch(updateSql, /eazinvoice_migration_manifest/);
});

test("accounting-period write composition is dormant and requires trusted construction", () => {
  const serverSql = fs.readFileSync(new URL("../apps/api/src/server.js", import.meta.url), "utf8");
  const adapterSql = fs.readFileSync(new URL("../apps/api/src/accounting-period-write-adapters.js", import.meta.url), "utf8");
  assert.match(serverSql, /enableAccountingPeriodWriteAdapters === true/);
  assert.match(serverSql, /onAccountingPeriodWriteAdaptersConstructed/);
  assert.match(serverSql, /void accountingPeriodWriteAdapters/);
  assert.match(adapterSql, /update requires all editable fields/);
  assert.match(serverSql, /candidateAccountingPeriodWritesEnabled/);
  assert.match(serverSql, /accountingPeriodWriteAdapters\.create/);
  assert.match(serverSql, /accountingPeriodWriteAdapters\.transition/);
  assert.match(serverSql, /Unsupported accounting-period status transition/);
  assert.match(serverSql, /candidateAccountingPeriodUpdate/);
});
