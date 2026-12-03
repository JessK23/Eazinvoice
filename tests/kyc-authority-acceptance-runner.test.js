import assert from "node:assert/strict";
import test from "node:test";
import { KYC_ACCEPTANCE_MIGRATIONS } from "../scripts/kyc-acceptance-migration-manifest.mjs";
import { buildKycAcceptancePlan, buildKycConnectionConfigs, buildKycFixturePlan, createKycAssertionReport, evaluateKycAssertionResults, executeMigrationPlan, extractMigrationLedgerName, KYC_ASSERTION_CATALOG, KYC_EXECUTABLE_SLICE, provisionDisposableKycAuthority, readMigrationLedgerState, stripInitialUtf8Bom } from "../scripts/run-kyc-authority-acceptance.mjs";

test("KYC acceptance plan uses authoritative migrations plus explicit 052 only", async () => {
  const plan = await buildKycAcceptancePlan();
  assert.ok(plan.migrationFiles.some((file) => file.endsWith("042_kyc_authoritative_verification.sql")));
  assert.ok(plan.migrationFiles.at(-1).endsWith("052_trusted_kyc_decision_authority_candidate.sql"));
  assert.deepEqual(plan.excludedCandidates, ["050_capability_bound_rls_remediation_candidate.sql", "051_company_entitlement_authority_candidate.sql"]);
  assert.equal(plan.cases.length, 20);
  assert.deepEqual(plan.cases, KYC_ASSERTION_CATALOG.map(([id]) => id));
  assert.equal(plan.migrationEntries.length, 46);
  assert.deepEqual(plan.migrationEntries.map((entry) => entry.file), KYC_ACCEPTANCE_MIGRATIONS.map(([file]) => file));
  assert.equal(plan.migrationEntries.find((entry) => entry.file.startsWith("032_"))?.ledgerName, "032_tenant_authorization_capability");
  assert.equal(plan.migrationEntries.find((entry) => entry.file.startsWith("033_"))?.ledgerName, "033_team_member_invitations_capability");
});

test("mandatory assertions cannot silently become PASS before PostgreSQL execution", () => {
  const report = createKycAssertionReport();
  assert.equal(report.length, 20);
  assert.ok(report.every((entry) => entry.status === "BLOCKED"));
  assert.ok(report.every((entry) => entry.sqlstate === null));
});

test("KYC acceptance runner source has explicit target and no ambient fallback", async () => {
  const source = await (await import("node:fs/promises")).readFile("scripts/run-kyc-authority-acceptance.mjs", "utf8");
  assert.match(source, /KYC_ACCEPTANCE_CONFIRM/);
  assert.match(source, /Ambient DATABASE_URL is forbidden/);
  assert.match(source, /Protected PostgreSQL port is forbidden/);
  assert.match(source, /--execute/);
  assert.match(source, /052_trusted_kyc_decision_authority_candidate/);
});

test("first eight KYC assertions have deterministic fixture identities", () => {
  assert.equal(KYC_EXECUTABLE_SLICE.length, 8);
  const fixture = buildKycFixturePlan();
  assert.equal(fixture.sql.length, 3);
  assert.match(fixture.sql[0], /kyc_verification_cases/);
  assert.match(fixture.sql[0], /ON CONFLICT \(id\) DO NOTHING/);
  assert.equal(fixture.identities.companyA, "fixture-kyc-company-a");
  assert.equal(fixture.identities.companyB, "fixture-kyc-company-b");
  assert.equal(new Set(Object.values(fixture.identities)).size, 6);
});

test("executable slice requires separate role sessions and reports SQLSTATE failures", async () => {
  const source = await (await import("node:fs/promises")).readFile("scripts/run-kyc-authority-acceptance.mjs", "utf8");
  assert.match(source, /separate admin, writer and tenant pools/);
  assert.match(source, /error\.code/);
  assert.match(source, /KYC-08/);
  assert.match(source, /ROLLBACK/);
});

test("connection contract creates independent admin, writer and tenant sessions", () => {
  const configs = buildKycConnectionConfigs({ host: "127.0.0.1", port: "55483", database: "eazinvoice_kyc_acceptance", adminUser: "postgres", adminPassword: "a", writerUser: "eazinvoice_kyc_writer", writerPassword: "b", tenantUser: "eazinvoice_tenant_runtime", tenantPassword: "c" });
  assert.equal(configs.admin.user, "postgres");
  assert.equal(configs.writer.user, "eazinvoice_kyc_writer");
  assert.equal(configs.tenant.user, "eazinvoice_tenant_runtime");
  assert.notEqual(configs.writer.user, configs.admin.user);
  assert.notEqual(configs.tenant.user, configs.admin.user);
});

test("runner provisions roles before opening independent role sessions", async () => {
  const source = await (await import("node:fs/promises")).readFile("scripts/run-kyc-authority-acceptance.mjs", "utf8");
  const migration = source.lastIndexOf("executeMigrationPlan(adminPool, plan.migrationFiles)");
  const provision = source.lastIndexOf("provisionDisposableRolePasswords(adminPool, target)");
  const writerPool = source.indexOf("writerPool = new Pool(pools.writer)");
  assert.ok(migration >= 0 && provision > migration && writerPool > provision);
  assert.match(source, /ALTER ROLE eazinvoice_kyc_writer PASSWORD \$\{sqlLiteral\(target\.writerPassword\)\}/);
  assert.match(source, /ALTER ROLE eazinvoice_tenant_runtime PASSWORD \$\{sqlLiteral\(target\.tenantPassword\)\}/);
  assert.match(source, /replaceAll\("'", "''"\)/);
  assert.doesNotMatch(source, /console\.log\([^\n]*Password/);
});

test("identity verification distinguishes Docker host port from PostgreSQL internal port", async () => {
  const source = await (await import("node:fs/promises")).readFile("scripts/run-kyc-authority-acceptance.mjs", "utf8");
  assert.match(source, /expectedInternalPort = 5432/);
  assert.match(source, /hostPortTarget: Number\(target\.port\)/);
  assert.match(source, /sqlstate: error\.code \|\| null/);
  assert.match(source, /IDENTITY_MISMATCH/);
  assert.match(source, /KYC_EXECUTABLE_SLICE/);
});

test("fresh preflight accepts an absent ledger without querying the relation", async () => {
  const queries = [];
  const state = await readMigrationLedgerState({ query: async (sql) => { queries.push(sql); return { rows: [{ relation: null }] }; } });
  assert.deepEqual(state, { exists: false, count: 0 });
  assert.equal(queries.length, 1);
  assert.doesNotMatch(queries[0], /FROM public\.eazinvoice_migrations/);
});

test("ledger inspection distinguishes existing and partially initialized targets", async () => {
  let call = 0;
  const existing = await readMigrationLedgerState({ query: async () => (++call === 1 ? { rows: [{ relation: "eazinvoice_migrations" }] } : { rows: [{ count: 3 }] }) });
  assert.deepEqual(existing, { exists: true, count: 3 });
  const source = await (await import("node:fs/promises")).readFile("scripts/run-kyc-authority-acceptance.mjs", "utf8");
  assert.match(source, /userTables/);
  assert.match(source, /Target contains existing application objects; refusing reuse/);
});

test("post-initialization missing ledger is reported as a real 42P01 failure", async () => {
  const state = await readMigrationLedgerState({ query: async () => ({ rows: [{ relation: null }] }) });
  assert.equal(state.exists, false);
  const source = await (await import("node:fs/promises")).readFile("scripts/run-kyc-authority-acceptance.mjs", "utf8");
  assert.match(source, /Migration chain did not create public\.eazinvoice_migrations/);
  assert.match(source, /code: "42P01"/);
});

test("migration execution is sequential and verifies each committed ledger record", async () => {
  const calls = [];
  const client = { query: async (sql, values) => { calls.push({ sql, values }); return sql.startsWith("SELECT 1 FROM") ? { rowCount: 1, rows: [{}] } : { rowCount: 0, rows: [] }; }, release() {} };
  const pool = { connect: async () => client };
  await executeMigrationPlan(pool, ["001.sql", "002.sql"], async (file) => file.startsWith("001")
    ? "INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('001_postgres_foundation')"
    : "INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('002_postgres_state_document')");
  assert.deepEqual(calls.filter((call) => call.sql.includes("INSERT INTO public.eazinvoice_migrations")).map((call) => call.sql.includes("001_") ? "001" : "002"), ["001", "002"]);
  assert.equal(calls.filter((call) => call.sql.startsWith("SELECT 1 FROM")).length, 2);
});

test("ledger recognition accepts compact INSERT syntax used by migration 009 and both 006 files", async () => {
  const checked = [];
  const client = { query: async (sql, values) => { if (sql.startsWith("SELECT 1 FROM")) { checked.push(values[0]); return { rowCount: 1, rows: [{}] }; } return { rowCount: 0, rows: [] }; }, release() {} };
  const pool = { connect: async () => client };
  await executeMigrationPlan(pool, ["006-a.sql", "006-b.sql", "009.sql"], async (file) => file === "009.sql"
    ? "insert into eazinvoice_migrations(migration_name, applied_at) values ('009_accounting_journals_and_books', now())"
    : `INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('${file === "006-a.sql" ? "006_business_audit_events" : "006_compliance_engine_foundation"}')`);
  assert.deepEqual(checked, ["006_business_audit_events", "006_compliance_engine_foundation", "009_accounting_journals_and_books"]);
});

test("ledger parser ignores unrelated numeric literals such as ledger account 1110", async () => {
  const sql = "INSERT INTO eazinvoice_ledger_accounts (id) VALUES ('1110');\nINSERT INTO eazinvoice_migrations (migration_name) VALUES ('027_company_bootstrap_authority');";
  assert.equal(extractMigrationLedgerName(sql), "027_company_bootstrap_authority");
  assert.equal(extractMigrationLedgerName("-- INSERT INTO eazinvoice_migrations (migration_name) VALUES ('fake')\nINSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('009_accounting_journals_and_books');"), "009_accounting_journals_and_books");
  assert.equal(extractMigrationLedgerName("INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('a'); INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('b');"), null);
});

test("migration failure prevents later migrations and assertions", async () => {
  const calls = [];
  const client = { query: async (sql) => { calls.push(sql); if (sql === "BAD") throw Object.assign(new Error("migration failed"), { code: "42P01" }); return sql.startsWith("SELECT") ? { rowCount: 1, rows: [{}] } : { rowCount: 0, rows: [] }; }, release() {} };
  const pool = { connect: async () => client };
  await assert.rejects(() => executeMigrationPlan(pool, ["001.sql", "002.sql"], async (file) => file.startsWith("001") ? "BAD" : "GOOD"), /migration failed/);
  assert.equal(calls.includes("GOOD"), false);
});

test("runner does not report the twenty-case catalog as executed", async () => {
  const source = await (await import("node:fs/promises")).readFile("scripts/run-kyc-authority-acceptance.mjs", "utf8");
  assert.match(source, /executeKycSecuritySlice/);
  assert.match(source, /status: outcome\.status, assertions/);
  assert.doesNotMatch(source, /createKycAssertionReport\(\{ available: true \}\)/);
});

test("migration reader strips only an initial UTF-8 BOM", () => {
  assert.equal(stripInitialUtf8Bom("\uFEFFBEGIN; SELECT 1;"), "BEGIN; SELECT 1;");
  assert.equal(stripInitialUtf8Bom("-- comment\n\uFEFFBEGIN;"), "-- comment\n\uFEFFBEGIN;");
  assert.equal(stripInitialUtf8Bom("BEGIN; SELECT '\uFEFF';"), "BEGIN; SELECT '\uFEFF';");
});

test("migration execution sends BOM-free SQL and preserves normal SQL", async () => {
  const executed = [];
  const client = { query: async (sql) => { executed.push(sql); return sql.startsWith("SELECT 1 FROM") ? { rowCount: 1, rows: [{}] } : { rowCount: 0, rows: [] }; }, release() {} };
  const pool = { connect: async () => client };
  await executeMigrationPlan(pool, ["bom.sql", "normal.sql"], async (file) => file === "bom.sql"
    ? "\uFEFFBEGIN; INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('bom')"
    : "BEGIN; INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('normal')");
  assert.equal(executed[0].startsWith("\uFEFF"), false);
  assert.ok(executed.some((sql) => sql.startsWith("\uFEFF") === false && sql.includes("INSERT INTO public.eazinvoice_migrations (migration_name) VALUES ('bom')")));
  assert.ok(executed.some((sql) => sql.startsWith("BEGIN;") && sql.includes("'normal'")));
});

test("runner is pinned to the eighth disposable acceptance target", async () => {
  const source = await (await import("node:fs/promises")).readFile("scripts/run-kyc-authority-acceptance.mjs", "utf8");
  assert.match(source, /requiredTarget = "kyc-acceptance-8"/);
  assert.match(source, /target\.port !== "55490"/);
  assert.match(source, /target\.database !== "eazinvoice_kyc_acceptance_8"/);
});

test("complete 46-file chain simulation preserves order and verifies every ledger", async () => {
  const plan = await buildKycAcceptancePlan();
  const submitted = [];
  const client = { query: async (sql) => { if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(sql)) return { rowCount: 0, rows: [] }; if (sql.startsWith("SELECT 1 FROM")) return { rowCount: 1, rows: [{}] }; submitted.push(sql); return { rowCount: 0, rows: [] }; }, release() {} };
  await executeMigrationPlan({ connect: async () => client }, plan.migrationFiles);
  assert.equal(submitted.length, 46);
  assert.match(submitted[0], /eazinvoice_migrations/);
  assert.match(submitted.at(-1), /052_trusted_kyc_decision_authority_candidate/);
});

test("authority role is provisioned before migration 052 policy references", async () => {
  const calls = [];
  const pool = { query: async (sql) => { calls.push(sql); if (sql.includes("rolcanlogin")) return { rowCount: 1, rows: [{ rolcanlogin: false, rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: false, rolinherit: false, rolreplication: false }] }; return { rowCount: 0, rows: [] }; } };
  await provisionDisposableKycAuthority(pool);
  assert.match(calls[0], /FROM pg_roles/);
  assert.match(calls[1], /CREATE ROLE eazinvoice_kyc_authority NOLOGIN NOSUPERUSER NOBYPASSRLS/);
  const migration = await (await import("node:fs/promises")).readFile("database/migrations/052_trusted_kyc_decision_authority_candidate.sql", "utf8");
  assert.ok(migration.indexOf("CREATE ROLE eazinvoice_kyc_authority") < migration.indexOf("CREATE POLICY kyc_authority_cases"));
  assert.match(migration, /rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole/);
  assert.match(migration, /NOT rolcanlogin AND NOT rolinherit AND NOT rolreplication/);
  assert.match(migration, /KYC authority role has unsafe attributes/);
});

test("authority provisioning rejects reuse before CREATE ROLE", async () => {
  const calls = [];
  const pool = { query: async (sql) => { calls.push(sql); return { rowCount: 1, rows: [{}] }; } };
  await assert.rejects(() => provisionDisposableKycAuthority(pool), /pre-existing KYC authority role/i);
  assert.equal(calls.some((sql) => sql.startsWith("CREATE ROLE")), false);
});

test("KYC decision function is created before ownership and privilege references", async () => {
  const migration = await (await import("node:fs/promises")).readFile("database/migrations/052_trusted_kyc_decision_authority_candidate.sql", "utf8");
  const create = migration.indexOf("CREATE OR REPLACE FUNCTION public.eazinvoice_commit_kyc_decision");
  const firstReference = Math.min(
    migration.indexOf("REVOKE ALL ON FUNCTION public.eazinvoice_commit_kyc_decision"),
    migration.indexOf("ALTER FUNCTION public.eazinvoice_commit_kyc_decision"),
  );
  assert.ok(create >= 0);
  assert.ok(firstReference > create);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.eazinvoice_commit_kyc_decision\(\s*p_decision_id text[\s\S]*p_decided_at timestamptz/);
});

test("authority validates cases without direct verification-case mutation privilege", async () => {
  const migration = await (await import("node:fs/promises")).readFile("database/migrations/052_trusted_kyc_decision_authority_candidate.sql", "utf8");
  assert.doesNotMatch(migration, /GRANT UPDATE ON public\.kyc_verification_cases TO eazinvoice_kyc_authority/);
  assert.doesNotMatch(migration, /kyc_authority_cases_lock/);
  assert.doesNotMatch(migration, /kyc_verification_cases[\s\S]*FOR UPDATE/);
  assert.doesNotMatch(migration, /GRANT UPDATE ON public\.kyc_verification_cases TO eazinvoice_kyc_writer/);
  assert.match(migration, /REVOKE INSERT, UPDATE, DELETE ON public\.kyc_decisions FROM eazinvoice_tenant_runtime/);
});

test("KYC decision locking precedes state reads and remains transaction-scoped", async () => {
  const migration = await (await import("node:fs/promises")).readFile("database/migrations/052_trusted_kyc_decision_authority_candidate.sql", "utf8");
  const lock = migration.indexOf("pg_advisory_xact_lock(hashtextextended(p_business_id, 0))");
  const caseRead = migration.indexOf("FROM public.kyc_verification_cases");
  const decisionRead = migration.indexOf("FROM public.kyc_decisions WHERE id = p_decision_id");
  assert.ok(lock >= 0 && caseRead > lock && decisionRead > lock);
  assert.match(migration, /BEGIN\s+[\s\S]*pg_advisory_xact_lock[\s\S]*END;/);
  assert.doesNotMatch(migration, /SELECT 1 FROM public\.kyc_verification_cases[\s\S]*FOR UPDATE/);
});

test("fixtures commit before independent assertion sessions read them", async () => {
  const source = await (await import("node:fs/promises")).readFile("scripts/run-kyc-authority-acceptance.mjs", "utf8");
  const fixtureCommit = source.indexOf('await adminPool.query("COMMIT")');
  const firstWriterUse = source.indexOf("writerPool.query", fixtureCommit);
  assert.ok(fixtureCommit >= 0 && firstWriterUse > fixtureCommit);
});

test("acceptance aggregation fails closed for mixed, blocked, missing and unexpected results", () => {
  const passed = KYC_EXECUTABLE_SLICE.map(([id]) => ({ id, status: "PASS" }));
  assert.deepEqual(evaluateKycAssertionResults(passed), { status: "PASS", exitCode: 0, reason: "All executable assertions passed" });
  assert.equal(evaluateKycAssertionResults(passed.map((entry, index) => index === 2 ? { ...entry, status: "FAIL" } : entry)).exitCode, 1);
  assert.equal(evaluateKycAssertionResults(passed.map((entry, index) => index === 2 ? { ...entry, status: "BLOCKED" } : entry)).exitCode, 1);
  assert.equal(evaluateKycAssertionResults(passed.slice(0, -1)).exitCode, 1);
  assert.equal(evaluateKycAssertionResults(passed.map((entry, index) => index === 2 ? { ...entry, status: "ERROR" } : entry)).exitCode, 1);
});
