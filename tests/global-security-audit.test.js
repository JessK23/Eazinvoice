import test from "node:test";
import assert from "node:assert/strict";
import { createGlobalSecurityAuditRepository } from "../apps/api/src/global-security-audit.js";

test("global security audit writes a sanitized session revocation event", async () => {
  const calls = [];
  const repo = createGlobalSecurityAuditRepository({
    id: () => "audit-1",
    now: () => "2026-10-31T00:00:00.000Z",
    query: async (text, values) => calls.push({ text, values }),
  });
  const result = await repo.recordSessionRevocation({ actorUserId: "admin-1", targetUserId: "user-1", targetSessionReference: "a".repeat(64), metadata: { scope: "global-admin" } });
  assert.deepEqual(result, { eventId: "audit-1", eventType: "session.revoked", idempotencyKey: "session.revoked:admin-1:" + "a".repeat(64) });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].values[0], "audit-1");
  assert.equal(calls[0].values[2], "session.revoked");
  assert.equal(calls[0].values[5], "a".repeat(64));
  assert.doesNotMatch(calls[0].text, /token|password|secret/i);
});

test("global security audit derives a stable retry key", async () => {
  const calls = [];
  const repo = createGlobalSecurityAuditRepository({ id: () => "audit-2", query: async (text, values) => calls.push(values) });
  await repo.recordSessionRevocation({ actorUserId: "admin-1", targetSessionReference: "c".repeat(64) });
  await repo.recordSessionRevocation({ actorUserId: "admin-1", targetSessionReference: "c".repeat(64) });
  assert.equal(calls[0][1], calls[1][1]);
});

test("global security audit rejects malformed session references", async () => {
  const repo = createGlobalSecurityAuditRepository({ query: async () => { throw new Error("must not write"); } });
  await assert.rejects(() => repo.recordSessionRevocation({ actorUserId: "admin-1", targetSessionReference: "raw-token" }), /SHA-256 session reference/);
});

test("global security audit propagates writer failure", async () => {
  const repo = createGlobalSecurityAuditRepository({ query: async () => { throw new Error("writer unavailable"); } });
  await assert.rejects(() => repo.recordSessionRevocation({ actorUserId: "admin-1", targetSessionReference: "b".repeat(64) }), /writer unavailable/);
});
