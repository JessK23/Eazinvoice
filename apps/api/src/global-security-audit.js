import crypto from "node:crypto";
import { withPostgresConnection } from "./postgres.js";

function safeJson(value) {
  return JSON.stringify(value ?? {});
}

export function createGlobalSecurityAuditRepository({ query, now = () => new Date().toISOString(), id = () => crypto.randomUUID() } = {}) {
  if (typeof query !== "function") throw new Error("Global security audit repository requires a query function.");
  return {
    async recordSessionRevocation({ actorUserId, targetUserId = null, targetSessionReference, businessId = null, metadata = {}, idempotencyKey = null }) {
      if (!actorUserId || !targetSessionReference) throw new Error("Global security audit requires an authenticated actor and target session reference.");
      if (String(targetSessionReference).length !== 64 || !/^[a-f0-9]+$/i.test(targetSessionReference)) {
        throw new Error("Global security audit requires a SHA-256 session reference.");
      }
      const eventId = id();
      const key = String(idempotencyKey || `session.revoked:${actorUserId}:${String(targetSessionReference).toLowerCase()}`);
      await query(
        `insert into eazinvoice_global_security_audit_events
          (event_id, idempotency_key, event_type, actor_user_id, target_user_id, target_session_reference, business_id, metadata, occurred_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::timestamptz)
         on conflict (idempotency_key) do nothing`,
        [eventId, key, "session.revoked", String(actorUserId), targetUserId ? String(targetUserId) : null, String(targetSessionReference).toLowerCase(), businessId ? String(businessId) : null, safeJson(metadata), now()],
      );
      return { eventId, eventType: "session.revoked", idempotencyKey: key };
    },
  };
}

export async function recordGlobalSessionRevocationAudit(input) {
  const connectionString = String(process.env.EAZINVOICE_SECURITY_AUDIT_DATABASE_URL || "").trim();
  if (!connectionString) throw new Error("Global security audit writer is not configured.");
  return withPostgresConnection(connectionString, (client) => createGlobalSecurityAuditRepository({ query: (text, values) => client.query(text, values) }).recordSessionRevocation(input));
}
