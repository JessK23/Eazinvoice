import assert from "node:assert/strict";
import test from "node:test";
import { createWriteFootprint, instrumentPostgresClient, withRollbackOnlyPostgresTransaction } from "../apps/api/src/postgres-write-footprint.js";
import { createTransactionScopedPostgresPersistenceAdapter } from "../apps/api/src/postgres-persistence-adapter.js";
import { assertPostgresWriteBudgetBaseline, derivePostgresWriteBudget } from "../apps/api/src/postgres-write-budget.js";
import { withPostgresTransaction } from "../apps/api/src/postgres.js";

function inspector() {
  return createWriteFootprint({ enabled: true, environment: "test", databaseName: "eazinvoice_test" });
}

test("write-footprint collector distinguishes inserts, updates and deletes", () => {
  const footprint = inspector();
  footprint.record({ sql: "insert into eazinvoice_records values ($1)", rowCount: 3 });
  footprint.record({ sql: "update eazinvoice_state_documents set state = $1", rowCount: 1 });
  footprint.record({ sql: "delete from eazinvoice_records", rowCount: 7 });
  assert.deepEqual(footprint.summary(), {
    inserts: 3,
    updates: 1,
    deletes: 7,
    unclassified: 0,
    total: 11,
    statements: 3,
    maxTotalRows: null,
    exceeded: false,
    effects: [
      { operation: "insert", table: "eazinvoice_records", rowCount: 3 },
      { operation: "update", table: "eazinvoice_state_documents", rowCount: 1 },
      { operation: "delete", table: "eazinvoice_records", rowCount: 7 },
    ],
  });
});

test("collector ignores read and transaction-control statements", () => {
  const footprint = inspector();
  footprint.record({ sql: "select 1", rowCount: 1 });
  footprint.record({ sql: "begin", rowCount: 0 });
  footprint.record({ sql: "commit", rowCount: 0 });
  assert.equal(footprint.summary().total, 0);
  assert.equal(footprint.summary().statements, 0);
});

test("instrumentation observes executed client queries without changing their results", async () => {
  const calls = [];
  const client = {
    async query(...args) {
      calls.push(args);
      return { rowCount: 2, rows: [{ ok: true }] };
    },
    release() { return undefined; },
  };
  const footprint = inspector();
  const instrumented = instrumentPostgresClient(client, footprint);
  const result = await instrumented.query("insert into eazinvoice_records values ($1)", ["x"]);
  assert.deepEqual(result.rows, [{ ok: true }]);
  assert.equal(calls.length, 1);
  assert.equal(footprint.summary().inserts, 2);
});

test("upserts are counted as unclassified rather than falsely reported as inserts", () => {
  const footprint = inspector();
  footprint.record({ sql: "insert into eazinvoice_users values ($1) on conflict (id) do update set name = excluded.name", rowCount: 1 });
  footprint.record({ sql: "insert into eazinvoice_users values ($1) on conflict (id) do nothing", rowCount: 0 });
  assert.equal(footprint.summary().inserts, 0);
  assert.equal(footprint.summary().unclassified, 1);
  assert.equal(footprint.summary().total, 1);
});

test("write ceiling rejects the mutation that exceeds it and records the observed total", async () => {
  const footprint = createWriteFootprint({ enabled: true, environment: "test", databaseName: "eazinvoice_test", maxTotalRows: 2 });
  footprint.record({ sql: "insert into eazinvoice_records values ($1)", rowCount: 2 });
  assert.throws(() => footprint.record({ sql: "delete from eazinvoice_records", rowCount: 1 }), /ceiling exceeded/i);
  assert.equal(footprint.summary().total, 3);
  assert.equal(footprint.summary().exceeded, true);
  assert.throws(() => footprint.assertCanMutate(), /stopped/i);
});

test("rollback harness rolls back and rejects after the write ceiling is exceeded", async () => {
  const calls = [];
  const client = {
    async query(sql) {
      calls.push(sql);
      if (String(sql).startsWith("insert")) return { rowCount: 2 };
      return { rowCount: 0 };
    },
    release() { calls.push("release"); },
  };
  await assert.rejects(() => withRollbackOnlyPostgresTransaction(async (tx) => {
    await tx.query("insert into eazinvoice_records values ($1)", ["one"]);
    await tx.query("insert into eazinvoice_records values ($1)", ["two"]);
  }, {
    enabled: true, environment: "test", databaseName: "eazinvoice_test", maxTotalRows: 2,
    connect: async () => client,
  }), /ceiling exceeded/i);
  assert.equal(calls.filter((sql) => String(sql).startsWith("insert")).length, 2);
  assert.equal(calls.at(-2), "ROLLBACK");
  assert.equal(calls.at(-1), "release");
});

test("rollback-only harness owns transaction control and always rolls back", async () => {
  const calls = [];
  const client = {
    async query(...args) {
      calls.push(args[0]);
      if (String(args[0]).startsWith("insert")) return { rowCount: 1 };
      return { rowCount: 0 };
    },
    release() { calls.push("release"); },
  };
  const result = await withRollbackOnlyPostgresTransaction(async (tx) => {
    await tx.query("insert into eazinvoice_records values ($1)", ["temporary"]);
    await assert.rejects(() => tx.query("commit"), /owned by the rollback-only harness/i);
  }, {
    enabled: true,
    environment: "test",
    databaseName: "eazinvoice_test",
    connect: async () => client,
  });
  assert.equal(result.rolledBack, true);
  assert.equal(result.footprint.inserts, 1);
  assert.equal(calls.at(-2), "ROLLBACK");
  assert.equal(calls.at(-1), "release");
});

test("guarded service context never activates an application RLS bypass", async () => {
  const calls = [];
  const client = {
    async query(...args) {
      calls.push(args[0]);
      return { rowCount: 0, rows: [] };
    },
    release() { calls.push("release"); },
  };
  await withRollbackOnlyPostgresTransaction(async () => {}, {
    enabled: true,
    environment: "test",
    databaseName: "eazinvoice_test",
    serviceContext: true,
    connect: async () => client,
  });
  assert.equal(calls.some((sql) => String(sql).includes("app.rls_bypass")), false);
  assert.equal(calls.at(-2), "ROLLBACK");
  assert.equal(calls.at(-1), "release");
});

test("service context rejects production, non-test, and unguarded activation", async () => {
  const connect = async () => { throw new Error("connect should not be called"); };
  await assert.rejects(() => withRollbackOnlyPostgresTransaction(async () => {}, {
    enabled: true, environment: "production", databaseName: "eazinvoice_test", serviceContext: true, connect,
  }), /production/i);
  await assert.rejects(() => withRollbackOnlyPostgresTransaction(async () => {}, {
    enabled: true, environment: "test", databaseName: "eazinvoice", serviceContext: true, connect,
  }), /test database/i);
  await assert.rejects(() => withRollbackOnlyPostgresTransaction(async () => {}, {
    enabled: false, environment: "test", databaseName: "eazinvoice_test", serviceContext: true, connect,
  }), /disabled/i);
});

test("transaction-scoped persistence routes saves through the shared client", async () => {
  const client = { query() {} };
  const state = { users: [] };
  const adapter = createTransactionScopedPostgresPersistenceAdapter({ client, state, version: 4 });
  assert.equal(adapter.load(), state);
  await assert.rejects(() => adapter.save(state), /client\.query is not a function|Cannot read properties/i);
  assert.equal(adapter.state(), state);
  assert.equal(adapter.version(), 4);
});

test("setup operations can share an injected persistence mutation context", async () => {
  let state = {};
  let persistenceWrites = 0;
  const persistenceAdapter = {
    load: () => state,
    async save(nextState) {
      persistenceWrites += 1;
      state = nextState;
      return { version: persistenceWrites };
    },
    async mutateState(mutation) {
      persistenceWrites += 1;
      const outcome = await mutation(state, { version: persistenceWrites, client: { query() {} } });
      state = outcome.state || state;
      return { ...outcome, state, version: persistenceWrites };
    },
  };
  const { createStore } = await import("../apps/api/src/store.js");
  const store = createStore({}, { persistenceAdapter, persist: true, useSupabaseEmailOtp: false });
  const fixture = await store.createE2eFixture({
    owner: { name: "Shared Alpha", email: "shared-alpha@example.test" },
    betaOwner: { name: "Shared Beta", email: "shared-beta@example.test" },
  });
  const alpha = fixture.alphaBusiness;
  const owner = fixture.owner;
  const bank = await store.createBankAccount({ businessId: alpha.id, accountType: "bank", currency: "INR", displayName: "Shared Bank" });
  const cash = await store.createBankAccount({ businessId: alpha.id, accountType: "cash", currency: "INR", openingBalance: 500, displayName: "Shared Cash" });
  const ledger = store.exportState().ledgerAccounts.find((account) => account.businessId === alpha.id && account.accountCode === "5100");
  const openingEquity = store.exportState().ledgerAccounts.find((account) => account.businessId === alpha.id && account.accountCode === "3300");
  await store.createExpenseCategory({ businessId: alpha.id, actorUserId: owner.id, name: "Shared Category", defaultLedgerAccountId: ledger.id });
  await store.createOpeningBalanceSet({
    businessId: alpha.id,
    actorUserId: owner.id,
    cutoverDate: "2026-10-13",
    idempotencyKey: "shared-opening",
    lines: [
      { accountId: bank.ledgerAccountId, debit: 17850, credit: 0 },
      { accountId: cash.ledgerAccountId, debit: 500, credit: 0 },
      { accountId: openingEquity.id, debit: 0, credit: 18350 },
    ],
  });
  assert.equal(state.businesses.length, 2);
  assert.equal(state.bankAccounts.length, 2);
  assert.equal(state.expenseCategories.length, 1);
  assert.equal(state.accountingJournals.length, 1);
  assert.ok(persistenceWrites >= 5);
});

test("inspection is disabled by default and rejects production or non-test targets", () => {
  assert.throws(() => createWriteFootprint({ environment: "test", databaseName: "eazinvoice_test" }), /disabled/i);
  assert.throws(() => createWriteFootprint({ enabled: true, environment: "production", databaseName: "eazinvoice_test" }), /production/i);
  assert.throws(() => createWriteFootprint({ enabled: true, environment: "test", databaseName: "eazinvoice" }), /test database/i);
});

test("derives a baseline-aware ceiling from bounded projection refreshes and direct effects", () => {
  const budget = derivePostgresWriteBudget({
    baseline: { tableCounts: { records: 4, journals: 1 } },
    refreshes: [{ name: "fixture-save", known: true, beforeTableCounts: { records: 4, journals: 1 }, projectedTableCounts: { records: 9, journals: 2 } }],
    directEffects: [{ name: "audit", known: true, maxAffectedRows: 1 }],
    requiredPaths: ["fixture-save", "audit"],
  });
  assert.equal(budget.maxTotalRows, 17);
  assert.equal(budget.refreshBreakdown[0].tableBreakdown.records.affected, 13);
  assert.ok(budget.baselineToken);
});

test("write-budget derivation fails closed for unknown projection size or mutation path", () => {
  assert.throws(() => derivePostgresWriteBudget({
    baseline: { tableCounts: { records: 1 } },
    refreshes: [{ name: "projection", known: false, beforeTableCounts: { records: 1 }, projectedTableCounts: { records: 2 } }],
    requiredPaths: ["projection"],
  }), /not bounded/i);
  assert.throws(() => derivePostgresWriteBudget({
    baseline: { tableCounts: { records: 1 } },
    refreshes: [{ name: "projection", known: true, beforeTableCounts: { records: 1 }, projectedTableCounts: { records: 2 } }],
    requiredPaths: ["projection", ""],
  }), /mutation path/i);
  assert.throws(() => derivePostgresWriteBudget({
    baseline: { tableCounts: { records: 1 } },
    refreshes: [{ name: "projection", known: true, beforeTableCounts: { records: 1 }, projectedTableCounts: { records: 2 } }],
    requiredPaths: ["projection", "uncovered-path"],
  }), /unbounded mutation path/i);
});

test("write-budget derives each repeated refresh from its own pre-refresh state", () => {
  const budget = derivePostgresWriteBudget({
    baseline: { tableCounts: { records: 1 } },
    refreshes: [
      { name: "projection-1", known: true, beforeTableCounts: { records: 1 }, projectedTableCounts: { records: 3 } },
      { name: "projection-2", known: true, beforeTableCounts: { records: 3 }, projectedTableCounts: { records: 5 } },
    ],
    requiredPaths: ["projection-1", "projection-2"],
  });
  assert.equal(budget.maxTotalRows, 12);
});

test("write-budget baseline token invalidates a changed baseline", () => {
  const budget = derivePostgresWriteBudget({
    baseline: { tableCounts: { records: 1 }, digest: "a" },
    refreshes: [{ name: "projection", known: true, beforeTableCounts: { records: 1 }, projectedTableCounts: { records: 2 } }],
    requiredPaths: ["projection"],
  });
  assert.doesNotThrow(() => assertPostgresWriteBudgetBaseline(budget.baselineToken, budget.baseline));
  assert.throws(() => assertPostgresWriteBudgetBaseline(budget.baselineToken, { tableCounts: { records: 2 }, digest: "a" }), /baseline changed/i);
});

test("write-budget derivation rejects unbounded direct mutations and negative counts", () => {
  assert.throws(() => derivePostgresWriteBudget({
    baseline: { tableCounts: { records: 1 } },
    refreshes: [{ name: "projection", known: true, beforeTableCounts: { records: 1 }, projectedTableCounts: { records: 1 } }],
    directEffects: [{ known: false }],
    requiredPaths: ["projection"],
  }), /not bounded/i);
  assert.throws(() => derivePostgresWriteBudget({
    baseline: { tableCounts: { records: -1 } },
    refreshes: [{ name: "projection", known: true, beforeTableCounts: { records: -1 }, projectedTableCounts: { records: 1 } }],
    requiredPaths: ["projection"],
  }), /non-negative/i);
});

test("guarded API transaction rejects untrusted activation before connecting", async () => {
  await assert.rejects(() => withPostgresTransaction(async () => {}, {
    environment: "test",
    writeCeilingGuard: { testOnly: true, internalCaller: "http", databaseName: "eazinvoice_test", role: "eazinvoice_test_runtime", maxTotalRows: 1, footprint: inspector() },
  }), /trusted test-only caller/i);
});

