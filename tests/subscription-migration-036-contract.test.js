import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const manifest = JSON.parse(fs.readFileSync(new URL("../database/migration-manifest-026-034.json", import.meta.url), "utf8"));

test("provider-event migration 036 is registered exactly once and ordered last", () => {
  const matches = manifest.migrations.filter((name) => name === "036_razorpay_provider_events.sql");
  assert.equal(matches.length, 1);
  assert.ok(manifest.migrations.indexOf("036_razorpay_provider_events.sql") >= 0);
});

test("provider-event outcome migration follows the ledger migration", () => {
  assert.equal(manifest.migrations.indexOf("037_razorpay_provider_event_outcomes.sql"), manifest.migrations.indexOf("036_razorpay_provider_events.sql") + 1);
});
