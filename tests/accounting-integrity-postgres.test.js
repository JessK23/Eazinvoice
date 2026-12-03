import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const repository = fs.readFileSync(new URL("../apps/api/src/postgres-accounting-integrity.js", import.meta.url), "utf8");
const server = fs.readFileSync(new URL("../apps/api/src/server.js", import.meta.url), "utf8");
const migration = fs.readFileSync(new URL("../database/migrations/044_accounting_integrity_reversals_reconciliation.sql", import.meta.url), "utf8");

test("PostgreSQL integrity repository is company-scoped and transaction-bound", () => {
  assert.match(repository, /companyDataPlane\.transaction/);
  assert.match(repository, /where id = \$1 and business_id = \$2 for update/);
  assert.match(repository, /reverses_journal_id/);
  assert.match(repository, /ledger_debits_equal_credits/);
});

test("journal reversal and ledger/reconciliation HTTP paths are registered", () => {
  assert.match(server, /\/accounting\/journals\/reverse/);
  assert.match(server, /\/accounting\/ledger-transactions/);
  assert.match(server, /\/accounting\/reconciliation/);
});

test("reversal migration enforces one reversal per company journal", () => {
  assert.match(migration, /ADD COLUMN IF NOT EXISTS reverses_journal_id/);
  assert.match(migration, /eazinvoice_journal_reversal_once_idx/);
  assert.match(migration, /UNIQUE INDEX/);
});
