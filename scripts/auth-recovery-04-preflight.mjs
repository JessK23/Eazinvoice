import fs from "node:fs";
import { Pool } from "pg";
const env = {};
for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) { const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (match) env[match[1]] = match[2].replace(/^['"]|['"]$/g, ""); }
const url = new URL(env.DATABASE_URL);
const pool = new Pool({ connectionString: env.DATABASE_URL });
try { const database = await pool.query("select version() as version,current_database() as database,current_user as user,inet_server_addr()::text as server_addr,inet_server_port() as server_port"); const extensions = await pool.query("select extname from pg_extension order by extname"); console.log(JSON.stringify({ target: { host: url.hostname, database: url.pathname.slice(1), configuredStorage: env.EAZINVOICE_STORAGE }, database: database.rows[0], extensions: extensions.rows.map((row) => row.extname), backupAction: "NOT_EXECUTED", restoreAction: "NOT_EXECUTED", migrationAction: "NOT_EXECUTED" })); } finally { await pool.end(); }
