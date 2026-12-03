import test from "node:test";
import assert from "node:assert/strict";
import { isAccountingEventLedgerReady, mapLegacyAccountingEvent, reconcileLegacyAccountingEvents } from "../apps/api/src/accounting-event-reconciliation.js";

test("legacy event mapping preserves business, source identity and timestamp", () => {
  const mapped = mapLegacyAccountingEvent({ id: "legacy-1", eventType: "invoice_issued", sourceType: "invoice", sourceId: "inv-1", eventTimestamp: "2026-01-02T03:04:05Z" }, "biz-a");
  assert.equal(mapped.businessId, "biz-a");
  assert.equal(mapped.sourceId, "inv-1");
  assert.equal(mapped.eventTimestamp, "2026-01-02T03:04:05.000Z");
  assert.equal(mapped.metadata.legacySourceEventId, "legacy-1");
});

test("reconciliation is idempotent and reports malformed historical events", () => {
  const events = [
    { id: "legacy-1", eventType: "invoice_issued", sourceType: "invoice", sourceId: "inv-1", eventTimestamp: "2026-01-02T03:04:05Z" },
    { id: "legacy-1", eventType: "invoice_issued", sourceType: "invoice", sourceId: "inv-1", eventTimestamp: "2026-01-02T03:04:05Z" },
    { id: "bad", eventType: "invoice_issued", sourceType: "invoice" },
  ];
  const report = reconcileLegacyAccountingEvents(events, () => "biz-a");
  assert.equal(report.migrated.length, 1);
  assert.equal(report.exceptions.length, 1);
  assert.equal(report.complete, false);
});

test("event-ledger readiness fails closed until history and atomic writes are complete", () => {
  assert.equal(isAccountingEventLedgerReady({ historicalComplete: false, atomicWritesComplete: true }), false);
  assert.equal(isAccountingEventLedgerReady({ historicalComplete: true, atomicWritesComplete: true }), true);
  assert.equal(isAccountingEventLedgerReady({ historicalComplete: true, atomicWritesComplete: true, conflicts: 1 }), false);
});
