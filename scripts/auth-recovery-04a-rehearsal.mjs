import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { Pool } from "pg";

const BIN = "C:/Program Files/PostgreSQL/17/bin";
const recoveryRoot = path.join(process.env.LOCALAPPDATA || "C:/Users/Jess/AppData/Local", "EazInvoiceProtectedRecovery");
const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
const backupDir = path.join(recoveryRoot, stamp);
const backupFile = path.join(backupDir, "eazinvoice.source.dump");
const checksumFile = `${backupFile}.sha256`;
const rehearsalDb = `eazinvoice_rehearsal_${stamp}`.toLowerCase();

function loadEnv() { const out = {}; for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, ""); } return out; }
function run(exe, args, env) { const result = spawnSync(path.join(BIN, exe), args, { encoding: "utf8", env, windowsHide: true }); if (result.status !== 0) throw new Error(`${exe} failed: ${String(result.stderr || result.stdout).split("\n")[0].slice(0, 220)}`); return result.stdout; }
function redactedTarget(url) { const parsed = new URL(url); return { host: parsed.hostname, port: parsed.port || "5432", database: parsed.pathname.slice(1) }; }
function counts(row) { return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value)])); }

const env = loadEnv();
const sourceUrl = new URL(env.DATABASE_URL);
if (sourceUrl.hostname !== "localhost" && sourceUrl.hostname !== "127.0.0.1" && sourceUrl.hostname !== "::1") throw new Error("Source is not local loopback");
fs.mkdirSync(backupDir, { recursive: true });
const account = `${process.env.USERDOMAIN || ""}\\${process.env.USERNAME || ""}`.replace(/^\\+/, "");
if (!account || account.endsWith("\\")) throw new Error("Unable to determine current Windows account for backup ACL");
const acl = spawnSync("icacls.exe", [backupDir, "/inheritance:r", "/grant:r", `${account}:(OI)(CI)F`], { encoding: "utf8", windowsHide: true });
if (acl.status !== 0) throw new Error("Unable to restrict protected backup directory ACL");
const sourceConnectUrl = new URL(sourceUrl.toString());
sourceConnectUrl.password = "";
const sourceEnv = { ...process.env, PGPASSWORD: decodeURIComponent(sourceUrl.password), PGSSLMODE: "disable" };
const sourceArgs = ["--format=custom", "--file", backupFile, "--no-owner", "--no-privileges", "--dbname", sourceConnectUrl.toString()];
run("pg_dump.exe", sourceArgs, sourceEnv);
const hash = crypto.createHash("sha256").update(fs.readFileSync(backupFile)).digest("hex");
fs.writeFileSync(checksumFile, `${hash}  ${path.basename(backupFile)}\n`, { encoding: "utf8", mode: 0o600 });
const size = fs.statSync(backupFile).size;

const source = new Pool({ connectionString: env.DATABASE_URL, max: 1 });
const adminUrl = new URL(env.DATABASE_URL);
const basePool = new Pool({ connectionString: env.DATABASE_URL, max: 1 });
try {
  const exists = await basePool.query("select 1 from pg_database where datname=$1", [rehearsalDb]);
  if (exists.rowCount) throw new Error("Rehearsal database already exists");
  await basePool.query(`create database "${rehearsalDb}"`);
} finally { await basePool.end(); }
const rehearsalUrl = new URL(env.DATABASE_URL); rehearsalUrl.pathname = `/${rehearsalDb}`;
const rehearsalEnv = { ...process.env, PGPASSWORD: decodeURIComponent(rehearsalUrl.password), PGSSLMODE: "disable" };
const rehearsalConnectUrl = new URL(rehearsalUrl.toString());
rehearsalConnectUrl.password = "";
run("pg_restore.exe", ["--no-owner", "--no-privileges", "--dbname", rehearsalConnectUrl.toString(), backupFile], rehearsalEnv);
const rehearsal = new Pool({ connectionString: rehearsalUrl.toString(), max: 1 });
const queryCounts = async (pool) => {
  const result = await pool.query(`select
    (select count(*) from eazinvoice_users) as users,
    (select count(*) from eazinvoice_businesses) as businesses,
    (select count(*) from eazinvoice_team_members) as memberships,
    (select count(*) from eazinvoice_ledger_accounts) as ledger_accounts,
    (select count(*) from eazinvoice_journal_entries) as journal_entries,
    (select count(*) from eazinvoice_journal_lines) as journal_lines,
    (select count(*) from eazinvoice_subscriptions) as subscriptions`);
  return counts(result.rows[0]);
};
try {
  const before = await queryCounts(rehearsal);
  const migrationRows = await rehearsal.query("select migration_name from eazinvoice_migrations where migration_name in ($1,$2) order by migration_name", ["024_document_registry_foundation", "025_accounting_authority_alignment"]);
  const migrationPath = path.resolve("database/migrations/025_accounting_authority_alignment.sql");
  const migrationSql = fs.readFileSync(migrationPath, "utf8");
  await rehearsal.query("BEGIN");
  try { await rehearsal.query(migrationSql); await rehearsal.query("COMMIT"); } catch (error) { await rehearsal.query("ROLLBACK"); throw error; }
  const after = await queryCounts(rehearsal);
  const marker = await rehearsal.query("select migration_name from eazinvoice_migrations where migration_name=$1", ["025_accounting_authority_alignment"]);
  const authorityTables = await rehearsal.query("select table_name from information_schema.tables where table_schema='public' and table_name in ('eazinvoice_accounting_authority_migrations','eazinvoice_accounting_authority_mappings') order by table_name");
  const original = await source.query("select migration_name from eazinvoice_migrations where migration_name in ($1,$2) order by migration_name", ["024_document_registry_foundation", "025_accounting_authority_alignment"]);
  console.log(JSON.stringify({ status: "PASS", source: redactedTarget(env.DATABASE_URL), backup: { path: backupFile, checksum: hash, bytes: size }, rehearsal: { database: rehearsalDb, migrationBefore: migrationRows.rows, migrationMarkerAfter: marker.rows, authorityTables: authorityTables.rows, before, after, countsUnchanged: JSON.stringify(before) === JSON.stringify(after) }, originalAfter: original.rows, originalMigration025Present: original.rows.some((row) => row.migration_name === "025_accounting_authority_alignment") }));
} finally { await rehearsal.end(); await source.end(); }
