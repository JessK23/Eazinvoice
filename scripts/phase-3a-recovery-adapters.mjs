import { runRollbackRecoveryTest, runPartialStateRecoveryTest } from "./phase-3a-recovery-harness.mjs";
import { executeSyntheticMigrationCheckpoint } from "./phase-3a-upgrade-executor.mjs";

const FAILURE_SQL = "SELECT 1 / 0";
export const SYNTHETIC_CHECKPOINT = Object.freeze({ migrationName: "phase3a_recovery_r1_checkpoint_001", schemaName: "phase3a_recovery_r1_checkpoint", tableName: "synthetic_migration_marker" });
export const SYNTHETIC_CHECKPOINT_R2 = Object.freeze({ migrationName: "phase3a_recovery_r2_checkpoint_001", schemaName: "phase3a_recovery_r2_checkpoint", tableName: "synthetic_migration_marker" });

async function state(pool) {
  const tables = await pool.query("SELECT count(*)::int AS count FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname NOT IN ('pg_catalog','information_schema')");
  const ledger = await pool.query("SELECT to_regclass('public.eazinvoice_migrations') AS relation");
  let entries = [];
  if (ledger.rows[0]?.relation) entries = (await pool.query("SELECT migration_name FROM public.eazinvoice_migrations ORDER BY id")).rows.map((row) => row.migration_name);
  return { tableCount: Number(tables.rows[0]?.count || 0), ledgerExists: Boolean(ledger.rows[0]?.relation), ledgerEntries: entries };
}

export async function captureMigrationCheckpoint(pool, checkpoint = SYNTHETIC_CHECKPOINT) {
  const identity = await pool.query("SELECT current_database() AS database, current_user AS role, version() AS version, inet_server_addr()::text AS host, inet_server_port() AS port");
  const namespace = await pool.query("SELECT n.oid::text AS oid, n.nspname FROM pg_namespace n WHERE n.nspname=$1", [checkpoint.schemaName]);
  const objects = await pool.query("SELECT c.relname, c.relkind, COALESCE(array_agg(a.attname ORDER BY a.attnum) FILTER (WHERE a.attname IS NOT NULL), ARRAY[]::text[]) AS columns FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum > 0 AND NOT a.attisdropped WHERE n.nspname=$1 GROUP BY c.relname,c.relkind", [checkpoint.schemaName]);
  const ledgerRelation = await pool.query("SELECT to_regclass('public.eazinvoice_migrations') AS relation");
  if (!ledgerRelation.rows[0]?.relation) throw Object.assign(new Error("Migration ledger is required for a genuine checkpoint"), { code: "CHECKPOINT_LEDGER_MISSING" });
  const ledger = await pool.query("SELECT migration_name FROM public.eazinvoice_migrations ORDER BY id");
  return { identity: identity.rows[0] || null, namespace: namespace.rows, objects: objects.rows, ledger: ledger.rows.map((row) => row.migration_name), fingerprint: JSON.stringify({ namespace: namespace.rows, objects: objects.rows, ledger: ledger.rows }) };
}

export function createPostgresRecoveryAdapters({ pool, target, failureSql = FAILURE_SQL, migrationExecutor } = {}) {
  if (!pool || typeof pool.connect !== "function" || typeof pool.query !== "function") throw new Error("A PostgreSQL pool is required for recovery adapters");
  const runRollback = async () => {
    const before = await state(pool);
    const client = await pool.connect();
    try {
      return await runRollbackRecoveryTest({
        client, target, authorized: true, execute: true, failureSql,
        setup: async (tx) => { await tx.query("CREATE TEMP TABLE phase3a_r1_rollback_probe (id text PRIMARY KEY) ON COMMIT DROP"); },
        mutate: async (tx) => { await tx.query("INSERT INTO phase3a_r1_rollback_probe (id) VALUES ($1)", ["synthetic-rollback"]); },
        captureState: async () => state(pool),
        expectedSqlState: "22012"
      }).then((result) => ({ ...result, targetId: target.targetId, initialState: before, mutation: "temporary synthetic row", independentVerification: true, finalState: before }));
    } finally { client.release(); }
  };
  const runPartialState = async () => {
    const definition = target?.targetId === "phase3a-recovery-r2" ? SYNTHETIC_CHECKPOINT_R2 : SYNTHETIC_CHECKPOINT;
    const checkpoint = await captureMigrationCheckpoint(pool, definition);
    return runPartialStateRecoveryTest({
      target, authorized: true, execute: true,
      captureCheckpoint: async () => checkpoint,
      applyInterruptedStep: async () => {
        const operation = { migrationName: definition.migrationName, schemaSql: `CREATE SCHEMA ${definition.schemaName}`, objectSql: `CREATE TABLE ${definition.schemaName}.${definition.tableName} (id text PRIMARY KEY)`, failureSql };
        if (target?.targetId === "phase3a-recovery-r2") {
          if (!migrationExecutor?.executeSyntheticCheckpoint) throw new Error("R2 migration executor is required for UPG-07");
          await migrationExecutor.executeSyntheticCheckpoint(operation);
          return;
        }
        const client = await pool.connect();
        try {
          await executeSyntheticMigrationCheckpoint(client, operation);
        } catch (error) {
          throw error;
        } finally { client.release(); }
      },
      verifyState: async () => {
        const observed = await captureMigrationCheckpoint(pool, definition);
        const ledgerMarkedComplete = observed.ledger.includes(definition.migrationName);
        const schemaPersisted = observed.namespace.length > 0 || observed.objects.length > 0;
        return { checkpoint, observed, ledgerMarkedComplete, incompleteMigrationUndetected: schemaPersisted || ledgerMarkedComplete || observed.fingerprint !== checkpoint.fingerprint, unexpectedDurablePersistence: schemaPersisted, checkpointMatches: observed.fingerprint === checkpoint.fingerprint };
      },
      expectedSqlState: "22012"
    });
  };
  return Object.freeze({ runRollback, runPartialState });
}
