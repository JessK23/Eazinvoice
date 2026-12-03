import assert from "node:assert/strict";
import test from "node:test";
import { schemaReadinessQuery, validateInjectedSchemaReadiness } from "../apps/api/src/postgres-schema-readiness.js";

test("schema readiness succeeds when the required migration is present", async () => {
  const calls = [];
  const result = await validateInjectedSchemaReadiness({
    query: async (sql) => { calls.push(sql); return { rows: [
      { migration_name: "001_postgres_foundation" },
      { migration_name: "025_accounting_authority_alignment" },
    ] }; },
  });
  assert.equal(result.compatible, true);
  assert.equal(result.currentMigration, "025_accounting_authority_alignment");
  assert.deepEqual(calls, [schemaReadinessQuery]);
});

test("schema readiness fails closed when the required migration is absent", async () => {
  const result = await validateInjectedSchemaReadiness({ query: async () => ({ rows: [{ migration_name: "024_document_registry_foundation" }] }) });
  assert.equal(result.compatible, false);
});

test("schema readiness propagates query failures and requires injection", async () => {
  await assert.rejects(() => validateInjectedSchemaReadiness(), /explicitly injected/i);
  await assert.rejects(() => validateInjectedSchemaReadiness({ query: async () => { throw new Error("synthetic query failure"); } }), /synthetic query failure/);
});

test("readiness uses a fixed read-only ledger query and never ambient DATABASE_URL", async () => {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "synthetic-ambient-value";
  try {
    const queries = [];
    await validateInjectedSchemaReadiness({ query: async (sql) => { queries.push(sql); return { rows: [] }; } });
    assert.deepEqual(queries, ["select migration_name from eazinvoice_migrations order by migration_name"]);
    assert.doesNotMatch(queries[0], /insert|update|delete|alter|create|drop/i);
  } finally {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
});
