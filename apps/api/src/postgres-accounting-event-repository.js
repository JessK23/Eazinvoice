import { withPostgresClient, withPostgresTransaction } from "./postgres.js";

function required(value, label) {
  const normalized = String(value || "").trim();
  if (!normalized) throw new Error(`${label} is required.`);
  return normalized;
}

export async function insertFinancialEventInTransaction(client, input = {}) {
  if (!client || typeof client.query !== "function") throw new TypeError("A caller-owned PostgreSQL client is required.");
  const businessId = required(input.businessId, "Business ID");
  const eventId = required(input.id, "Event ID");
  const idempotencyKey = required(input.idempotencyKey, "Event idempotency key");
  const result = await client.query(
    `insert into public.eazinvoice_financial_events
      (id, business_id, event_type, source_type, source_id, source_status, event_timestamp,
       posting_status, idempotency_key, journal_id, metadata, failure_reason, posted_at, failed_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14)
     on conflict (business_id, idempotency_key) do update set id = public.eazinvoice_financial_events.id
     returning id, business_id, event_type, source_type, source_id, source_status, event_timestamp,
       posting_status, idempotency_key, journal_id, metadata, failure_reason, posted_at, failed_at`,
    [eventId, businessId, required(input.eventType, "Event type"), required(input.sourceType, "Source type"),
      required(input.sourceId, "Source ID"), String(input.sourceStatus || ""), input.eventTimestamp || new Date().toISOString(),
      String(input.postingStatus || "posted"), idempotencyKey, input.journalId || null, JSON.stringify(input.metadata || {}),
      String(input.failureReason || ""), input.postedAt || null, input.failedAt || null],
  );
  return result.rows[0];
}

export function createPostgresAccountingEventRepository({ query, withBusinessContext } = {}) {
  if (typeof query !== "function") throw new Error("Accounting event repository requires a query function.");
  if (typeof withBusinessContext !== "function") throw new Error("Accounting event repository requires an authorized business context.");

  return {
    async recordEvent(input = {}) {
      const businessId = required(input.businessId, "Business ID");
      const eventId = required(input.id, "Event ID");
      const idempotencyKey = required(input.idempotencyKey, "Event idempotency key");
      return withBusinessContext(businessId, async () => {
        const result = await query(
          `insert into public.eazinvoice_financial_events
            (id, business_id, event_type, source_type, source_id, source_status,
             event_timestamp, posting_status, idempotency_key, journal_id, metadata,
             failure_reason, posted_at, failed_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14)
           on conflict (business_id, idempotency_key) do update
             set id = public.eazinvoice_financial_events.id
           returning id, business_id, event_type, source_type, source_id,
                     source_status, event_timestamp, posting_status, idempotency_key,
                     journal_id, metadata, failure_reason, posted_at, failed_at`,
          [eventId, businessId, required(input.eventType, "Event type"), required(input.sourceType, "Source type"),
            required(input.sourceId, "Source ID"), String(input.sourceStatus || ""), input.eventTimestamp || new Date().toISOString(),
            String(input.postingStatus || "posted"), idempotencyKey, input.journalId || null,
            JSON.stringify(input.metadata || {}), String(input.failureReason || ""), input.postedAt || null, input.failedAt || null],
        );
        return result.rows[0];
      });
    },

    async listEvents({ businessId, eventType, sourceType, limit = 100, offset = 0 } = {}) {
      const authorizedBusinessId = required(businessId, "Business ID");
      const boundedLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
      const boundedOffset = Math.max(Number(offset) || 0, 0);
      return withBusinessContext(authorizedBusinessId, async () => {
        const values = [authorizedBusinessId];
        const filters = ["business_id = $1"];
        if (eventType) { values.push(String(eventType)); filters.push(`event_type = $${values.length}`); }
        if (sourceType) { values.push(String(sourceType)); filters.push(`source_type = $${values.length}`); }
        values.push(boundedLimit, boundedOffset);
        const result = await query(
          `select id, business_id, event_type, source_type, source_id, source_status,
                  event_timestamp, posting_status, idempotency_key, journal_id,
                  metadata, failure_reason, posted_at, failed_at
             from public.eazinvoice_financial_events
            where ${filters.join(" and ")}
            order by event_timestamp asc, id asc
            limit $${values.length - 1} offset $${values.length}`,
          values,
        );
        return result.rows;
      });
    },
  };
}

export async function listPostgresAccountingEvents(options = {}) {
  return withPostgresTransaction((client) => createPostgresAccountingEventRepository({
    query: client.query.bind(client),
    withBusinessContext: async (businessId, callback) => {
      await client.query("select set_config('app.business_id', $1, true)", [String(businessId)]);
      return callback();
    },
  }).listEvents(options), { businessId: options.businessId });
}
