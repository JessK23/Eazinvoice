import fs from "node:fs";
import { Pool } from "pg";

function loadEnv() {
  const out = {};
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) out[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
  return out;
}
const env = loadEnv();
const url = new URL(env.DATABASE_URL);
if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) throw new Error('Refusing non-local database');
const pool = new Pool({ connectionString: env.DATABASE_URL, max: 1 });
const counts = async () => (await pool.query(`select
  (select count(*) from eazinvoice_users) users,
  (select count(*) from eazinvoice_businesses) businesses,
  (select count(*) from eazinvoice_team_members) memberships,
  (select count(*) from eazinvoice_ledger_accounts) ledger_accounts,
  (select count(*) from eazinvoice_journal_entries) journal_entries,
  (select count(*) from eazinvoice_journal_lines) journal_lines,
  (select count(*) from eazinvoice_subscriptions) subscriptions`)).rows[0];
try {
  const before = await counts();
  const existing = await pool.query('select migration_name from eazinvoice_migrations where migration_name=$1', ['025_accounting_authority_alignment']);
  if (existing.rowCount) throw new Error('Migration 025 is already recorded; refusing duplicate execution');
  const sql = fs.readFileSync('database/migrations/025_accounting_authority_alignment.sql', 'utf8');
  await pool.query(sql);
  const after = await counts();
  const marker = await pool.query('select migration_name, applied_at from eazinvoice_migrations where migration_name=$1', ['025_accounting_authority_alignment']);
  const tables = await pool.query(`select table_name from information_schema.tables where table_schema='public' and table_name in ('eazinvoice_accounting_authority_migrations','eazinvoice_accounting_authority_mappings') order by table_name`);
  console.log(JSON.stringify({ status:'PASS', target:{host:url.hostname,port:url.port||'5432',database:url.pathname.slice(1)}, migration:'025_accounting_authority_alignment', marker:marker.rows, authorityTables:tables.rows, before, after, countsUnchanged:JSON.stringify(before)===JSON.stringify(after) }));
} finally { await pool.end(); }
