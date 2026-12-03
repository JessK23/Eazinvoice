const protectedDatabases = new Set(["eazinvoice", "eazinvoice_kyc_test", "eazinvoice_kyc_rls_rehearsal"]);

function validateTarget(connectionString) {
  if (!connectionString) throw new Error("Migration runner requires an explicit setup connection");
  const url = new URL(connectionString);
  if (!["localhost", "127.0.0.1", "::1"].includes(url.hostname)) throw new Error("Migration target must be local");
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (protectedDatabases.has(database) || !database.startsWith("eazinvoice_kyc_4b_")) throw new Error("Migration target is not an owned KYC-4B database");
  if (/tenant_runtime|tenant_broker/i.test(decodeURIComponent(url.username))) throw new Error("Migrations require a setup role, not a restricted runtime/broker role");
  return { host: url.hostname, database, user: decodeURIComponent(url.username) };
}

export async function runKyc4bMigrations({ execFile, connectionString, node = process.execPath, script = "scripts/postgres-check.mjs" } = {}) {
  if (typeof execFile !== "function") throw new Error("Migration runner requires injected process execution");
  const target = validateTarget(connectionString);
  const env = { ...process.env, DATABASE_URL: connectionString, KYC_4B_MIGRATION_TARGET: target.database };
  delete env.EAZINVOICE_SESSION_DATABASE_URL;
  const result = await execFile(node, [script, "--migrate"], { env });
  return { target, command: { node, script, args: ["--migrate"] }, output: String(result?.stdout || "") };
}
