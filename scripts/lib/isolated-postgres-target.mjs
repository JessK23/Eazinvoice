const PROTECTED_DATABASES = new Set(["eazinvoice", "eazinvoice_kyc_test", "eazinvoice_kyc_rls_rehearsal"]);

export function readIsolatedPostgresTarget(env = process.env) {
  const required = [
    "KYC_ISOLATED_PG_HOST", "KYC_ISOLATED_PG_PORT", "KYC_ISOLATED_PG_DATABASE",
    "KYC_ISOLATED_PG_USER", "KYC_ISOLATED_PG_PASSWORD", "KYC_ISOLATED_PG_BROKER_USER",
    "KYC_ISOLATED_PG_BROKER_PASSWORD", "KYC_ISOLATED_CLUSTER_ID", "KYC_EXPECTED_CLUSTER_ID",
  ];
  if (env.KYC_ISOLATED_TARGET !== "true") throw new Error("Explicit isolated target mode is required");
  const missing = required.filter((key) => !String(env[key] ?? "").trim());
  if (missing.length) throw new Error(`Incomplete isolated target configuration: ${missing.join(", ")}`);
  const port = Number(env.KYC_ISOLATED_PG_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid isolated PostgreSQL port");
  const host = String(env.KYC_ISOLATED_PG_HOST).trim().toLowerCase();
  const database = String(env.KYC_ISOLATED_PG_DATABASE).trim();
  if (!new Set(["127.0.0.1", "localhost", "::1"]).has(host)) throw new Error("Isolated PostgreSQL host must be local");
  if (PROTECTED_DATABASES.has(database)) throw new Error("Protected database target rejected");
  if (/render|supabase|production|prod/i.test(`${host} ${database}`)) throw new Error("Production-like target rejected");
  if (String(env.KYC_ISOLATED_CLUSTER_ID) !== String(env.KYC_EXPECTED_CLUSTER_ID)) throw new Error("Isolated cluster identity mismatch");
  if (env.DATABASE_URL) throw new Error("Application DATABASE_URL fallback is forbidden in isolated mode");
  if (env.KYC_USE_DOCKER === "true") throw new Error("Docker provisioning is forbidden in external isolated mode");
  return Object.freeze({ host, port, database, runtimeUser: String(env.KYC_ISOLATED_PG_USER), runtimePassword: String(env.KYC_ISOLATED_PG_PASSWORD), brokerUser: String(env.KYC_ISOLATED_PG_BROKER_USER), brokerPassword: String(env.KYC_ISOLATED_PG_BROKER_PASSWORD), clusterId: String(env.KYC_ISOLATED_CLUSTER_ID) });
}

export function redactIsolatedTarget(target) {
  return { host: target.host, port: target.port, database: target.database, runtimeUser: target.runtimeUser, brokerUser: target.brokerUser, clusterId: target.clusterId };
}

export const CANONICAL_D02_ASSERTIONS = Object.freeze(["A01", "A02", "A04", "A05", "A15", "C01", "C02", "D05", "D06", "E01", "E03"]);
