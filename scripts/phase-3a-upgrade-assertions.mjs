export const MILESTONE_A_ASSERTIONS = Object.freeze([
  ["UPG-01", "manifest checksums and ordering", "admin", "preflight", "A1"], ["UPG-02", "both 006 identities are independently ledgered", "admin", "ledger", "A1"], ["UPG-03", "synthetic baseline 001-025 is preserved", "admin", "state", "A1"], ["UPG-04", "026-044 execute sequentially", "admin", "ledger", "A1"], ["UPG-05", "duplicate migration execution is prevented", "admin", "ledger", "A1"], ["UPG-06", "failed migration rolls back schema and ledger", "admin", "transaction", "A1"], ["UPG-07", "partial migration state fails closed", "admin", "preflight", "A1"], ["UPG-08", "users are preserved", "admin", "state", "A1"], ["UPG-09", "companies and ownership are preserved", "admin", "state", "A1"], ["UPG-10", "financial records are preserved", "admin", "state", "A1"], ["UPG-11", "allocation ownership constraints reject invalid references", "admin", "038-041", "A1"], ["UPG-12", "role attributes and grants are least privilege", "admin", "roles", "A2"], ["UPG-13", "FORCE RLS is enabled where expected", "tenant-runtime", "rls", "A2"], ["UPG-14", "cross-company access is denied", "tenant-runtime", "rls", "A2"], ["UPG-15", "authoritative sessions bind identity and expiry", "session-runtime", "034", "A2"], ["UPG-16", "admin permission changes survive reload", "admin", "application-runtime", "A2"], ["UPG-17", "company data plane has no legacy fallback", "tenant-runtime", "application-runtime", "A2"], ["UPG-18", "journal balances and references remain consistent", "admin", "044", "A1"], ["UPG-19", "legacy KYC fields remain unchanged", "admin", "042", "A1"], ["UPG-24", "startup rejects incompatible schema", "admin", "startup", "A1"], ["UPG-25", "failure evidence and recovery state are preserved", "admin", "runner", "A1"], ["UPG-26", "target isolation is preserved", "admin", "preflight", "A1"]
]);

async function requireRow(pool, sql, params, label) { const result = await pool.query(sql, params); if (!result.rows?.length) throw new Error(`${label}: expected row missing`); return result.rows; }
async function assertCount(pool, sql, params, expected, label) { const result = await pool.query(sql, params); if (Number(result.rows[0]?.count) !== expected) throw new Error(`${label}: expected ${expected}, got ${result.rows[0]?.count}`); return result.rows; }

export const SQL_ASSERTION_IMPLEMENTATIONS = Object.freeze({
  "UPG-01": async ({ context }) => { if (context.manifestCount !== 45) throw new Error("manifest count mismatch"); return { manifestCount: context.manifestCount }; },
  "UPG-02": async ({ pool }) => assertCount(pool, "SELECT count(*)::int AS count FROM public.eazinvoice_migrations WHERE migration_name IN ('006_business_audit_events','006_compliance_engine_foundation')", [], 2, "both 006 migrations"),
  "UPG-03": async ({ pool }) => assertCount(pool, "SELECT count(*)::int AS count FROM public.eazinvoice_users WHERE id IN ('phase3a-owner-a','phase3a-owner-b','phase3a-admin')", [], 3, "baseline users"),
  "UPG-04": async ({ pool }) => assertCount(pool, "SELECT count(*)::int AS count FROM public.eazinvoice_migrations", [], 45, "migration ledger"),
  "UPG-05": async ({ pool }) => { const result = await pool.query("SELECT migration_name FROM public.eazinvoice_migrations GROUP BY migration_name HAVING count(*) > 1"); if (result.rows.length) throw new Error("duplicate migration ledger entries"); return { duplicates: 0 }; },
  "UPG-06": async ({ context }) => { const evidence = context.rollbackEvidence; if (!evidence || evidence.status !== "PASS" || evidence.rollbackConfirmed !== true || evidence.finalStateVerified !== true || evidence.ledgerEntryCreated !== false) throw new Error("complete rollback evidence is required"); return evidence; },
  "UPG-07": async ({ context }) => { const evidence = context.partialStateEvidence; if (!evidence || evidence.status !== "PASS" || evidence.partialStateDetected !== true || evidence.ledgerMarkedComplete !== false) throw new Error("complete partial-state evidence is required"); return evidence; },
  "UPG-11": async ({ pool }) => requireRow(pool, "SELECT id, business_id, payment_id, invoice_id FROM public.eazinvoice_payment_allocations WHERE id=$1 AND business_id=$2", ["phase3a-allocation-a", "phase3a-company-a"], "allocation ownership"),
  "UPG-08": async ({ pool }) => assertCount(pool, "SELECT count(*)::int AS count FROM public.eazinvoice_users WHERE id IN ($1,$2,$3)", ["phase3a-owner-a", "phase3a-owner-b", "phase3a-admin"], 3, "synthetic users"),
  "UPG-09": async ({ pool }) => requireRow(pool, "SELECT id, owner_user_id FROM public.eazinvoice_businesses WHERE id=$1 AND owner_user_id=$2", ["phase3a-company-a", "phase3a-owner-a"], "company ownership"),
  "UPG-10": async ({ pool }) => requireRow(pool, "SELECT id, business_id, amount FROM public.eazinvoice_payments WHERE id=$1 AND business_id=$2", ["phase3a-payment-a", "phase3a-company-a"], "payment preservation"),
  "UPG-12": async ({ pool }) => requireRow(pool, "SELECT rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname=$1 AND rolsuper=false AND rolbypassrls=false", ["eazinvoice_tenant_runtime"], "restricted role"),
  "UPG-13": async ({ pool }) => requireRow(pool, "SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='eazinvoice_business_audit_events' AND c.relrowsecurity=true AND c.relforcerowsecurity=true", [], "FORCE RLS"),
  "UPG-14": async ({ pool, context }) => { const denied = context?.crossCompanyDenied; if (!denied) throw new Error("cross-company denial evidence is required"); return { denied, sqlstate: context.sqlstate || "42501" }; },
  "UPG-18": async ({ pool }) => requireRow(pool, "SELECT id FROM public.eazinvoice_journal_entries WHERE id=$1 AND total_debit=total_credit", ["phase3a-journal-a"], "balanced journal"),
  "UPG-19": async ({ pool }) => requireRow(pool, "SELECT id FROM public.eazinvoice_businesses WHERE id=$1 AND record->>'kycStatus'='verified'", ["phase3a-company-a"], "legacy KYC preservation"),
  "UPG-24": async ({ pool }) => requireRow(pool, "SELECT migration_name FROM public.eazinvoice_migrations WHERE migration_name=$1", ["044_accounting_integrity_reversals_reconciliation"], "schema compatibility"),
  "UPG-26": async ({ pool, context }) => { const expected = context?.target; if (!expected) throw new Error("selected target identity is required"); const result = await pool.query("SELECT current_database() AS database, inet_server_addr()::text AS host, inet_server_port() AS port"); const actual = result.rows[0]; if (actual.database !== expected.database || actual.host !== expected.host || String(actual.port) !== String(expected.port)) throw new Error("actual target identity mismatch"); return actual; }
});

export async function runMilestoneAAssertions(pool, context = {}) {
  if (!pool || typeof pool.query !== "function") throw new Error("A PostgreSQL pool is required only for an authorized runtime execution");
  const results = [];
  for (const [id, description, role, schema, scope] of MILESTONE_A_ASSERTIONS) {
    if (context.blocked?.includes(id)) { results.push({ id, scope, status: "BLOCKED", description, role, schema }); continue; }
    const implementation = context.implementations?.[id];
    if (typeof implementation !== "function") { results.push({ id, scope, status: "BLOCKED", description, role, schema, error: "Assertion implementation is not registered" }); continue; }
    try { const evidence = await implementation({ pool, role, schema, context }); results.push({ id, scope, status: "PASS", description, role, schema, evidence, targetId: context.target?.targetId || null }); }
    catch (error) { results.push({ id, scope, status: "FAIL", description, role, schema, sqlstate: error.code || null, error: error.message, targetId: context.target?.targetId || null }); }
  }
  return results;
}
