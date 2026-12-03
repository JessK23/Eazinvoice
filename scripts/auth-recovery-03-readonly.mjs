import fs from "node:fs";
import { Pool } from "pg";

function env() { const out = {}; for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, ""); } return out; }
const config = env();
const pool = new Pool({ connectionString: config.DATABASE_URL, ssl: /render|supabase/i.test(config.DATABASE_URL || "") ? { rejectUnauthorized: false } : false, max: 1 });
const tableCounts = {};
try {
  const migrations = await pool.query("select migration_name, applied_at from public.eazinvoice_migrations where migration_name in ($1,$2) order by migration_name", ["024_document_registry_foundation", "025_accounting_authority_alignment"]);
  const tables = await pool.query("select table_name from information_schema.tables where table_schema='public' and table_name in ('eazinvoice_ledger_accounts','eazinvoice_accounting_authority_migrations','eazinvoice_accounting_authority_mappings') order by table_name");
  const columns = await pool.query("select table_name, column_name, data_type, is_nullable from information_schema.columns where table_schema='public' and table_name in ('eazinvoice_ledger_accounts','eazinvoice_accounting_authority_migrations','eazinvoice_accounting_authority_mappings') order by table_name, ordinal_position");
  for (const table of ["eazinvoice_ledger_accounts", "eazinvoice_users", "eazinvoice_businesses", "eazinvoice_team_members", "eazinvoice_journal_entries", "eazinvoice_journal_lines", "eazinvoice_financial_events", "eazinvoice_subscriptions"]) {
    try { const result = await pool.query(`select count(*)::int as count from public.${table}`); tableCounts[table] = result.rows[0].count; } catch (error) { tableCounts[table] = { unavailable: error.code || "query_error" }; }
  }
  const functions = await pool.query("select proname from pg_proc where proname in ('eazinvoice_current_business_id','eazinvoice_rls_bypass') order by proname");
  console.log(JSON.stringify({ status: "PASS", target: { host: new URL(config.DATABASE_URL).hostname, database: new URL(config.DATABASE_URL).pathname.slice(1) }, migrations, tables: tables.rows, columns: columns.rows, tableCounts, rlsFunctions: functions.rows }));
} catch (error) { console.log(JSON.stringify({ status: "BLOCKED", code: error.code || null, category: String(error.message || error).split("\n")[0].slice(0, 180) })); process.exitCode = 1; } finally { await pool.end(); }
