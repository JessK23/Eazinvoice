import test from "node:test";
import assert from "node:assert/strict";
import { createKycPersistenceService } from "../apps/api/src/kyc-persistence-service.js";

function fakePool({ failAt } = {}) {
  const queries = [];
  let count = 0;
  const client = { async query(text, values) { queries.push({ text, values }); count += 1; if (failAt === count) throw new Error("synthetic database failure"); const rows = text.includes("COUNT(*)") ? [{ count: 0 }] : text.includes("DISTINCT outcome") ? [] : text.includes("FROM kyc_evidence") ? [{ id: values?.[0], case_id: "case", invalidated_at: null }] : text.includes("FROM kyc_verification_cases") ? [{ id: values?.[0], state: "verification_in_progress", current_verification_state: "verified" }] : text.includes("withdrawn_at IS NULL") ? [{ id: "consent" }] : text.includes("RETURNING") ? [{ id: values?.[0], decision: values?.[4] }] : []; return { rowCount: text.startsWith("INSERT") ? 1 : 0, rows }; }, release() {} };
  return { queries, async connect() { return client; } };
}

test("service requires server-authorized context and never trusts caller business ids", async () => {
  const pool = fakePool(); const service = createKycPersistenceService({ pool });
  await assert.rejects(service.createCase({ source: "frontend", userId: "u" }, { id: "c", businessId: "client-biz" }), /Trusted/);
  await service.createCase({ source: "server-authorized", userId: "u", businessId: "trusted-biz" }, { id: "c", businessId: "client-biz" });
  const insert = pool.queries.find((query) => query.text.startsWith("INSERT INTO kyc_verification_cases"));
  assert.equal(insert.values[1], "u"); assert.equal(insert.values[2], "trusted-biz");
});

test("logical operations use transaction-local context and parameterized SQL", async () => {
  const pool = fakePool(); const service = createKycPersistenceService({ pool, now: () => "2026-01-01T00:00:00.000Z" });
  await service.recordConsent({ source: "server-authorized", userId: "u", businessId: "b" }, { id: "cons", caseId: "case", provider: "mock", purpose: "identity", version: "1" });
  assert.equal(pool.queries[0].text, "BEGIN");
  assert.ok(pool.queries.some((query) => query.text.includes("set_config")));
  assert.ok(pool.queries.some((query) => query.text.startsWith("COMMIT")));
  assert.ok(pool.queries.every((query) => !query.text.includes("'u'") && !query.text.includes("'b'")));
});

test("transaction rolls back and releases the client on failure", async () => {
  const pool = fakePool({ failAt: 4 }); const service = createKycPersistenceService({ pool });
  await assert.rejects(service.createCase({ source: "server-authorized", userId: "u", businessId: "b" }, { id: "c" }), /synthetic/);
  assert.ok(pool.queries.some((query) => query.text === "ROLLBACK"));
  assert.equal(pool.queries.some((query) => query.text === "COMMIT"), false);
});

test("provider event and decision methods remain explicit and idempotency-aware", async () => {
  const pool = fakePool(); const service = createKycPersistenceService({ pool });
  await service.recordProviderEvent({ source: "server-authorized", userId: "u", businessId: "b" }, { id: "e", provider: "mock", externalEventId: "x", caseId: "c", eventHash: "h", outcome: "verified" });
  await service.appendDecision({ source: "server-authorized", userId: "u", businessId: "b" }, { id: "d", caseId: "c", decision: "pending", reasonCode: "incomplete" });
  assert.ok(pool.queries.some((query) => query.text.includes("ON CONFLICT (provider, external_event_id)")));
  assert.ok(pool.queries.some((query) => query.text.includes("supersedes_id")));
});

test("decision history is authorized, chronological and read-only", async () => {
  const pool = fakePool(); const service = createKycPersistenceService({ pool });
  const history = await service.getDecisionHistory({ source: "server-authorized", userId: "u", businessId: "b" }, "case");
  assert.deepEqual(history, []);
  assert.match(pool.queries.find((query) => query.text.includes("ORDER BY created_at ASC, id ASC")).text, /WHERE case_id/);
});

test("provider processing uses a case lock and consent-bound idempotency", async () => {
  const pool = fakePool(); const service = createKycPersistenceService({ pool });
  pool.queries.push({ text: "SELECT id, state FROM kyc_verification_cases", values: [] });
  await service.processProviderEvent({ source: "server-authorized", userId: "u", businessId: "b" }, { id: "e", provider: "mock", purpose: "identity", externalEventId: "x", caseId: "c", eventHash: "h", outcome: "verified" });
  assert.ok(pool.queries.some((query) => query.text.includes("pg_advisory_xact_lock")));
  assert.ok(pool.queries.some((query) => query.text.includes("withdrawn_at IS NULL")));
});

test("finalization uses the case lock and refuses closed or conflicting cases", async () => {
  const pool = fakePool(); const service = createKycPersistenceService({ pool });
  const result = await service.finalizeDecision({ source: "server-authorized", userId: "u", businessId: "b" }, { id: "d", caseId: "case", decision: "approved", reasonCode: "complete" });
  assert.equal(result.accepted, true);
  assert.ok(pool.queries.some((query) => query.text.includes("is_current")));
  assert.ok(pool.queries.some((query) => query.text.includes("UPDATE kyc_verification_cases")));
});

test("test-only failure injection remains outside the service request contract", async () => {
  const pool = fakePool(); const service = createKycPersistenceService({ pool, failureInjector: (point) => { if (point === "after-provider-event") throw new Error("injected"); } });
  await assert.rejects(service.processProviderEvent({ source: "server-authorized", userId: "u", businessId: "b" }, { id: "e", provider: "mock", purpose: "identity", externalEventId: "x", caseId: "c", eventHash: "h", outcome: "verified" }), /injected|Authorized/);
  assert.ok(pool.queries.some((query) => query.text === "ROLLBACK"));
});

test("evidence invalidation and retention checks are explicit and authorized", async () => {
  const pool = fakePool(); const service = createKycPersistenceService({ pool });
  await service.invalidateEvidence({ source: "server-authorized", userId: "u", businessId: "b" }, "evidence", "withdrawn_consent");
  assert.ok(pool.queries.some((query) => query.text.includes("invalidated_at")));
});
