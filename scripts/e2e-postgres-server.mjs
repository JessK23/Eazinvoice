import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { createServerAsync } from "../apps/api/src/server.js";
import { createWriteFootprint } from "../apps/api/src/postgres-write-footprint.js";
import { validateAcceptanceDatabaseConfiguration } from "../apps/api/src/acceptance-database-config.js";

const root = process.cwd();
const envPath = path.join(root, ".env.test.local");
if (!fs.existsSync(envPath)) throw new Error("Guarded PostgreSQL E2E requires .env.test.local.");

for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
  if (match) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
}

process.env.NODE_ENV = "test";
process.env.EAZINVOICE_ENV = "test";
process.env.EAZINVOICE_STORAGE = "postgres";
process.env.EAZINVOICE_CORE_TABLE_SYNC = "false";
process.env.EAZINVOICE_POSTGRES_DUAL_WRITE = "false";
process.env.EAZINVOICE_E2E_AUTH = "true";
process.env.EAZINVOICE_WRITE_FOOTPRINT_INSPECTION = "true";
if (!String(process.env.EAZINVOICE_E2E_AUTH_SECRET || "").trim()) throw new Error("Guarded PostgreSQL E2E requires EAZINVOICE_E2E_AUTH_SECRET from the test runner.");
const port = Number(process.env.PORT || 3102);
const expectedDatabase = "eazinvoice_test";
const expectedRole = "eazinvoice_test_runtime";
const ceiling = Number(process.env.EAZINVOICE_WRITE_CEILING || "");
if (!Number.isInteger(ceiling) || ceiling <= 0) throw new Error("Guarded PostgreSQL E2E requires a positive EAZINVOICE_WRITE_CEILING.");
const reversalCeiling = Number(process.env.EAZINVOICE_REVERSAL_WRITE_CEILING || "");
if (!Number.isInteger(reversalCeiling) || reversalCeiling <= 0) throw new Error("Guarded PostgreSQL E2E requires a positive EAZINVOICE_REVERSAL_WRITE_CEILING.");
if (!process.env.DATABASE_URL) throw new Error("Guarded PostgreSQL E2E requires DATABASE_URL from .env.test.local.");
if (!process.env.EAZINVOICE_SESSION_DATABASE_URL) throw new Error("Guarded PostgreSQL E2E requires EAZINVOICE_SESSION_DATABASE_URL from .env.test.local.");

const probe = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: false });
await probe.connect();
const identity = (await probe.query("select current_database() database,current_user role")).rows[0];
await probe.end();
if (identity.database !== expectedDatabase || identity.role !== expectedRole) {
  throw new Error(`Guarded PostgreSQL E2E identity mismatch: ${identity.database}/${identity.role}`);
}
const configured = validateAcceptanceDatabaseConfiguration({
  appUrl: process.env.DATABASE_URL,
  sessionUrl: process.env.EAZINVOICE_SESSION_DATABASE_URL,
  expectedPort: new URL(process.env.DATABASE_URL).port,
  expectedDatabase,
  appRole: expectedRole,
  sessionRole: new URL(process.env.EAZINVOICE_SESSION_DATABASE_URL).username,
});
if (configured.database !== expectedDatabase) throw new Error("Guarded PostgreSQL E2E database configuration mismatch.");

const guardFactory = (operation = "") => {
  const ceilings = {
    "e2e.session.bootstrap": 0,
    "expense.post": Number(process.env.EAZINVOICE_WRITE_CEILING || ""),
    "expense.reverse": Number(process.env.EAZINVOICE_REVERSAL_WRITE_CEILING || ""),
  };
  const maxTotalRows = ceilings[operation];
  if (!Number.isInteger(maxTotalRows) || maxTotalRows < 0) throw new Error(`No calibrated write ceiling is configured for operation ${operation || "unknown"}.`);
  return {
  testOnly: true,
  internalCaller: "phase-3e16-api",
  databaseName: expectedDatabase,
  role: expectedRole,
  maxTotalRows,
  footprint: createWriteFootprint({ enabled: true, environment: "test", databaseName: expectedDatabase, maxTotalRows }),
};
};

const server = await createServerAsync({ postgresWriteCeilingGuardFactory: guardFactory });
server.listen(port);
console.log(`Guarded PostgreSQL E2E server listening on http://localhost:${port}`);
console.log(`Guarded PostgreSQL E2E target: ${expectedDatabase}/${expectedRole}; ceiling=${ceiling}`);

function shutdown() { server.close(() => process.exit(0)); }
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
