const DML_PATTERN = /^\s*(insert|update|delete|merge)\b/i;
const TABLE_PATTERNS = [
  /^\s*insert\s+into\s+([\w.]+)/i,
  /^\s*update\s+([\w.]+)/i,
  /^\s*delete\s+from\s+([\w.]+)/i,
  /^\s*merge\s+into\s+([\w.]+)/i,
];

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function mutationKind(sql) {
  const text = String(sql || "").trim();
  const plain = text.match(DML_PATTERN)?.[1]?.toLowerCase();
  if (!plain) {
    if (/\b(insert|update|delete|merge)\b/i.test(text)) return "unclassified";
    return null;
  }
  if (/\bon\s+conflict\b/i.test(text) || /^\s*with\b/i.test(text)) return "unclassified";
  return plain === "merge" ? "unclassified" : plain;
}

function assertInspectionAllowed(options = {}) {
  const enabled = options.enabled === true
    || ["1", "true", "yes", "on"].includes(normalize(process.env.EAZINVOICE_WRITE_FOOTPRINT_INSPECTION));
  const environment = normalize(options.environment || process.env.NODE_ENV);
  const database = normalize(options.databaseName);
  if (!enabled) throw new Error("Postgres write-footprint inspection is disabled.");
  if (environment === "production") throw new Error("Write-footprint inspection is unavailable in production.");
  if (!database || !database.endsWith("_test")) throw new Error("Write-footprint inspection requires a test database target.");
}

export function createWriteFootprint(options = {}) {
  assertInspectionAllowed(options);
  const effects = [];
  const maxTotalRows = options.maxTotalRows === undefined ? null : Number(options.maxTotalRows);
  if (maxTotalRows !== null && (!Number.isInteger(maxTotalRows) || maxTotalRows < 0)) {
    throw new Error("Write-footprint ceiling must be a non-negative integer.");
  }
  let exceeded = false;
  return {
    assertCanMutate() {
      if (exceeded) throw new Error("Write-footprint ceiling exceeded; transaction mutation is stopped.");
    },
    record({ sql = "", rowCount = 0 } = {}) {
      const operation = mutationKind(sql);
      if (!operation) return;
      const count = Number.isFinite(Number(rowCount)) ? Number(rowCount) : 0;
      const table = TABLE_PATTERNS.map((pattern) => String(sql).match(pattern)?.[1]).find(Boolean) || "";
      effects.push({ operation, table, rowCount: count });
      const total = effects.reduce((sum, effect) => sum + effect.rowCount, 0);
      if (maxTotalRows !== null && total > maxTotalRows) {
        exceeded = true;
        throw new Error(`Write-footprint ceiling exceeded: ${total} > ${maxTotalRows}.`);
      }
    },
    summary() {
      const summary = { inserts: 0, updates: 0, deletes: 0, unclassified: 0, total: 0, statements: effects.length, maxTotalRows, exceeded };
      effects.forEach(({ operation, rowCount }) => {
        if (operation === "insert") summary.inserts += rowCount;
        if (operation === "update") summary.updates += rowCount;
        if (operation === "delete") summary.deletes += rowCount;
        if (operation === "unclassified") summary.unclassified += rowCount;
        summary.total += rowCount;
      });
      return { ...summary, effects: effects.map((effect) => ({ ...effect })) };
    },
  };
}

export function instrumentPostgresClient(client, footprint) {
  if (!client || typeof client.query !== "function") throw new Error("A PostgreSQL client is required.");
  if (!footprint || typeof footprint.record !== "function") throw new Error("A write-footprint collector is required.");
  return new Proxy(client, {
    get(target, property, receiver) {
      if (property !== "query") return Reflect.get(target, property, receiver);
      return async (...args) => {
        footprint.assertCanMutate();
        const result = await target.query(...args);
        const sql = typeof args[0] === "string" ? args[0] : args[0]?.text || "";
        footprint.record({ sql, rowCount: result?.rowCount || 0 });
        return result;
      };
    },
  });
}

function assertRollbackHarnessAllowed(options = {}) {
  const enabled = options.enabled === true
    || ["1", "true", "yes", "on"].includes(normalize(process.env.EAZINVOICE_WRITE_FOOTPRINT_INSPECTION));
  const environment = normalize(options.environment || process.env.NODE_ENV);
  const database = normalize(options.databaseName);
  if (!enabled) throw new Error("Rollback-only Postgres harness is disabled.");
  if (environment === "production") throw new Error("Rollback-only Postgres harness is unavailable in production.");
  if (!database || !database.endsWith("_test")) throw new Error("Rollback-only Postgres harness requires a test database target.");
}

function assertServiceContextAllowed(options = {}) {
  if (options.serviceContext !== true) return;
  const environment = normalize(options.environment || process.env.NODE_ENV);
  const database = normalize(options.databaseName);
  if (environment === "production") throw new Error("Test service context is unavailable in production.");
  if (!database || !database.endsWith("_test")) throw new Error("Test service context requires a test database target.");
  if (options.enabled !== true && !["1", "true", "yes", "on"].includes(normalize(process.env.EAZINVOICE_WRITE_FOOTPRINT_INSPECTION))) {
    throw new Error("Test service context requires the guarded rollback harness.");
  }
}

function rollbackOnlyClient(client) {
  return new Proxy(client, {
    get(target, property, receiver) {
      if (property !== "query") return Reflect.get(target, property, receiver);
      return async (...args) => {
        const sql = String(typeof args[0] === "string" ? args[0] : args[0]?.text || "").trim();
        if (/^(begin|commit|rollback)\b/i.test(sql)) {
          throw new Error("Transaction control is owned by the rollback-only harness.");
        }
        return target.query(...args);
      };
    },
  });
}

export async function withRollbackOnlyPostgresTransaction(callback, options = {}) {
  assertRollbackHarnessAllowed(options);
  assertServiceContextAllowed(options);
  if (typeof callback !== "function") throw new Error("A rollback-only callback is required.");
  if (typeof options.connect !== "function") throw new Error("A test-only connection provider is required.");
  const client = await options.connect();
  const footprint = options.footprint || createWriteFootprint({
    enabled: true,
    environment: options.environment || process.env.NODE_ENV,
    databaseName: options.databaseName,
    maxTotalRows: options.maxTotalRows,
  });
  let started = false;
  try {
    await client.query("BEGIN");
    started = true;
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [String(options.advisoryLockKey || "eazinvoice:write-footprint")]);
    await callback(instrumentPostgresClient(rollbackOnlyClient(client), footprint), { footprint });
    return { rolledBack: true, footprint: footprint.summary() };
  } finally {
    if (started) await client.query("ROLLBACK");
    if (typeof client.release === "function") client.release();
  }
}

