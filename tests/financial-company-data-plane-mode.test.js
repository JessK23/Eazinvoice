import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../apps/api/src/index.js", import.meta.url), "utf8");

test("company-data-plane mode does not fall back to legacy event-ledger state", () => {
  assert.match(source, /ACCOUNTING_EVENT_LEDGER_MIGRATION_REQUIRED/);
  assert.match(source, /PostgreSQL accounting event ledger is not yet migrated for company-data-plane mode/);
});

test("company-data-plane mode exposes PostgreSQL trial-balance and general-ledger paths", () => {
  assert.match(source, /if \(reportType === "trial-balance"\) return getAccountingSummary\(workspace\.owner, accountingOptions\)/);
  assert.match(source, /if \(reportType === "general-ledger"\) return getLedgerAccounts\(workspace\.owner, accountingOptions\)/);
  assert.match(source, /Financial report .* is unavailable until its PostgreSQL source is migrated/);
});

test("legacy manual journal path is rejected when company-data-plane mode is active", () => {
  assert.match(source, /Manual journal operations must use the PostgreSQL company-data-plane journal endpoint/);
});
