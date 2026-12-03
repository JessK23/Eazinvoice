export const REQUIRED_SCHEMA_MIGRATION = "025_accounting_authority_alignment";

const LEDGER_QUERY = "select migration_name from eazinvoice_migrations order by migration_name";

export async function validateInjectedSchemaReadiness({ query } = {}, requiredMigration = REQUIRED_SCHEMA_MIGRATION) {
  if (typeof query !== "function") {
    throw new Error("Schema readiness requires an explicitly injected read-only query interface.");
  }
  const result = await query(LEDGER_QUERY);
  if (!result || !Array.isArray(result.rows)) {
    throw new Error("Schema readiness query returned an invalid result.");
  }
  const migrations = result.rows.map((row) => row?.migration_name).filter((name) => typeof name === "string");
  const currentMigration = migrations.at(-1) || "";
  return {
    compatible: migrations.includes(requiredMigration),
    requiredMigration,
    currentMigration,
    appliedCount: migrations.length,
  };
}

export const schemaReadinessQuery = LEDGER_QUERY;
