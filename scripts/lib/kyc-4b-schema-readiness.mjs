const requiredTables = ["kyc_verification_cases", "kyc_consents", "kyc_provider_attempts", "kyc_evidence", "kyc_decisions", "kyc_provider_events"];

export async function assertKyc4bSchemaReady({ query } = {}) {
  if (typeof query !== "function") throw new Error("KYC-4B schema readiness requires an explicit query");
  const tables = await query("select table_name from information_schema.tables where table_schema = 'public' and table_name = any($1)", [requiredTables]);
  const found = new Set((tables?.rows || []).map((row) => row.table_name));
  const missing = requiredTables.filter((name) => !found.has(name));
  if (missing.length) throw new Error(`KYC-4B schema readiness failed; missing tables: ${missing.join(", ")}; expected migration 042_kyc_authoritative_verification`);
  const columns = await query("select table_name, column_name from information_schema.columns where table_schema = 'public' and table_name = any($1)", [requiredTables]);
  const keys = new Set((columns?.rows || []).map((row) => `${row.table_name}.${row.column_name}`));
  for (const required of ["kyc_verification_cases.id", "kyc_verification_cases.user_id", "kyc_verification_cases.business_id", "kyc_evidence.case_id", "kyc_decisions.case_id"]) if (!keys.has(required)) throw new Error(`KYC-4B schema readiness failed; missing column ${required}`);
  const policies = await query("select tablename, policyname from pg_policies where schemaname = 'public' and tablename = any($1)", [requiredTables]);
  if ((policies?.rows || []).length < requiredTables.length) throw new Error("KYC-4B schema readiness failed; tenant RLS policies are incomplete");
  return { migration: "042_kyc_authoritative_verification", tables: requiredTables.length, rlsPolicies: policies.rows.length };
}
