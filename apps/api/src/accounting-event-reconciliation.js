import crypto from "node:crypto";

function text(value) {
  return String(value ?? "").trim();
}

function stableId(event, businessId) {
  const source = [businessId, event.id, event.eventType, event.sourceType, event.sourceId].map(text).join("|");
  return `legacy-event:${crypto.createHash("sha256").update(source).digest("hex")}`;
}

export function mapLegacyAccountingEvent(event = {}, businessId) {
  const canonicalBusinessId = text(businessId || event.businessId);
  if (!canonicalBusinessId) throw new Error("A canonical business ID is required.");
  const sourceId = text(event.sourceId || event.source_id);
  const eventType = text(event.eventType || event.event_type);
  const sourceType = text(event.sourceType || event.source_type);
  if (!eventType || !sourceType || !sourceId) throw new Error("Legacy event lacks required source identity.");
  const timestamp = event.eventTimestamp || event.event_timestamp || event.createdAt || event.created_at;
  if (!timestamp || Number.isNaN(new Date(timestamp).getTime())) throw new Error("Legacy event lacks a valid timestamp.");
  const sourceEventId = text(event.id);
  return {
    id: stableId(event, canonicalBusinessId),
    businessId: canonicalBusinessId,
    eventType,
    sourceType,
    sourceId,
    eventTimestamp: new Date(timestamp).toISOString(),
    postingStatus: text(event.postingStatus || event.posting_status || "posted"),
    idempotencyKey: `legacy:${canonicalBusinessId}:${sourceEventId || `${sourceType}:${sourceId}:${eventType}`}`,
    journalId: text(event.journalId || event.journal_id) || null,
    metadata: { ...(event.metadata || {}), legacySourceEventId: sourceEventId || null, reconciliationVersion: "1" },
  };
}

export function reconcileLegacyAccountingEvents(events = [], businessResolver, existing = []) {
  if (typeof businessResolver !== "function") throw new Error("A business resolver is required.");
  const destinationKeys = new Set(existing.map((event) => `${event.businessId}:${event.idempotencyKey}`));
  const migrated = [];
  const exceptions = [];
  const seen = new Set();
  for (const source of events) {
    try {
      const businessId = businessResolver(source);
      const mapped = mapLegacyAccountingEvent(source, businessId);
      const key = `${mapped.businessId}:${mapped.idempotencyKey}`;
      if (seen.has(key) || destinationKeys.has(key)) continue;
      seen.add(key);
      migrated.push(mapped);
    } catch (error) {
      exceptions.push({ sourceId: text(source.id), reason: error.message });
    }
  }
  return {
    migrated,
    exceptions,
    sourceCount: events.length,
    destinationCount: migrated.length,
    skippedExisting: events.length - migrated.length - exceptions.length,
    complete: exceptions.length === 0,
  };
}

export function isAccountingEventLedgerReady({ historicalComplete = false, atomicWritesComplete = false, conflicts = 0, exceptions = 0 } = {}) {
  return historicalComplete && atomicWritesComplete && Number(conflicts) === 0 && Number(exceptions) === 0;
}
