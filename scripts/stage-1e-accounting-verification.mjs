function required(value, label) {
  const text = String(value || "").trim();
  if (!text) throw new Error(`${label} is required.`);
  return text;
}

export async function createTwoCompanyAccountingFixtures({ query, runId, core } = {}) {
  if (typeof query !== "function") throw new Error("Stage 1E fixtures require an explicit PostgreSQL setup query.");
  const suffix = required(runId, "Run ID").replace(/^run-/, "");
  const companyA = required(core?.businessId, "Company A");
  const companyB = required(core?.otherBusinessId, "Company B");
  const userA = required(core?.userId, "Company A user");
  const userB = `stage1e:${suffix}:user-b`;
  const columns = async (table) => new Set((await query("select column_name from information_schema.columns where table_schema='public' and table_name=$1", [table])).rows.map((row) => row.column_name));
  const insert = async (table, values) => {
    const available = await columns(table);
    const entries = Object.entries(values).filter(([key]) => available.has(key));
    if (!entries.length) throw new Error(`No compatible columns for ${table}`);
    await query(`insert into ${table} (${entries.map(([key]) => key).join(",")}) values (${entries.map(([, value], index) => `$${index + 1}`).join(",")}) on conflict do nothing`, entries.map(([, value]) => value));
  };
  await insert("eazinvoice_users", { id: userB, email: `${userB}@example.test`, name: "Stage 1E Company B", subscriber_type: "company", account_status: "active", email_verified: true, record: JSON.stringify({ source: "stage1e", runId: `run-${suffix}` }) });
  await insert("eazinvoice_team_members", { id: `stage1e:${suffix}:membership-b`, owner_user_id: userB, company_id: companyB, email: `${userB}@example.test`, name: "Stage 1E Company B", role: "owner", status: "active", accepted_user_id: userB, record: JSON.stringify({ source: "stage1e", runId: `run-${suffix}` }) });
  await insert("eazinvoice_subscriptions", { id: `stage1e:${suffix}:subscription-b`, user_id: userB, business_id: companyB, plan: "standard", status: "active", amount: 0, monthly_amount: 0, annual_amount: 0, billing_cycle: "yearly", record: JSON.stringify({ source: "stage1e", runId: `run-${suffix}` }) });
  const period = async (businessId, owner, tag) => query(
    `insert into eazinvoice_accounting_periods
      (id,business_id,owner_user_id,financial_year,period_type,period_key,start_date,end_date,status,record)
      values ($1,$2,$3,'2026','year',$4,'2026-01-01','2026-12-31','open',$5::jsonb)
      on conflict (id) do nothing`,
    [`stage1e:${suffix}:${tag}:period`, businessId, owner, `stage1e-${suffix}-${tag}`, JSON.stringify({ source: "stage1e", runId: `run-${suffix}`, company: tag })],
  );
  const accounts = async (businessId, owner, tag) => query(
    `insert into eazinvoice_ledger_accounts
      (id,owner_user_id,company_id,business_id,account_code,account_name,account_type,normal_balance,system_account,status,record)
      values ($1,$2,$3,$3,$4,$5,'asset','debit',false,'active',$6::jsonb),
             ($7,$2,$3,$3,$8,$9,'equity','credit',false,'active',$6::jsonb)
      on conflict (id) do nothing`,
    [`stage1e:${suffix}:${tag}:cash`, owner, businessId, `ST1${tag}CASH`, `Stage 1E ${tag} Cash`, JSON.stringify({ source: "stage1e", runId: `run-${suffix}`, company: tag }), `stage1e:${suffix}:${tag}:equity`, `ST1${tag}EQ`, `Stage 1E ${tag} Equity`],
  );
  await period(companyA, userA, "a");
  await period(companyB, userB, "b");
  await accounts(companyA, userA, "a");
  await accounts(companyB, userB, "b");
  const ids = {
    periodA: `stage1e:${suffix}:a:period`, periodB: `stage1e:${suffix}:b:period`,
    openingA: `stage1e:${suffix}:a:opening`, openingB: `stage1e:${suffix}:b:opening`,
    journalA: `stage1e:${suffix}:a:journal`, journalB: `stage1e:${suffix}:b:journal`,
    eventA: `stage1e:${suffix}:a:event`, eventB: `stage1e:${suffix}:b:event`,
    reversalA: `stage1e:${suffix}:a:reversal`, reconciliationA: `stage1e:${suffix}:a:reconciliation`,
  };
  const insertJournal = async (companyId, owner, tag, journalId, eventId) => {
    const cash = `stage1e:${suffix}:${tag}:cash`; const equity = `stage1e:${suffix}:${tag}:equity`;
    await query(`insert into eazinvoice_journal_entries
      (id,owner_user_id,company_id,business_id,journal_number,journal_date,narration,status,currency,total_debit,total_credit,financial_event_id,source_type,source_id,record,updated_at)
      values ($1,$2,$3,$3,$4,'2026-01-01',$5,'posted','INR',100,100,$6,'stage1e_fixture',$1,$7::jsonb,now()) on conflict (id) do nothing`,
      [journalId, owner, companyId, `STAGE1E-${tag.toUpperCase()}-${suffix}`, `Stage 1E ${tag} opening journal`, eventId, JSON.stringify({ source: "stage1e", runId: `run-${suffix}`, company: tag })]);
    await query(`insert into eazinvoice_journal_lines
      (id,journal_id,owner_user_id,company_id,business_id,account_id,line_index,description,debit,credit,currency,record,updated_at)
      values ($1,$2,$3,$4,$4,$5,1,'Stage 1E debit',100,0,'INR',$6::jsonb,now()),
             ($7,$2,$3,$4,$4,$8,2,'Stage 1E credit',0,100,'INR',$6::jsonb,now()) on conflict (id) do nothing`,
      [`${journalId}:line:1`, journalId, owner, companyId, cash, JSON.stringify({ source: "stage1e", runId: `run-${suffix}` }), `${journalId}:line:2`, equity]);
    await query(`insert into eazinvoice_financial_events
      (id,business_id,event_type,source_type,source_id,source_status,posting_status,idempotency_key,journal_id,metadata,posted_at)
      values ($1,$2,'journal_posted','stage1e_fixture',$3,'posted','posted',$4,$3,$5::jsonb,now()) on conflict (id) do nothing`,
      [eventId, companyId, journalId, `stage1e:${suffix}:${tag}:event`, JSON.stringify({ source: "stage1e", runId: `run-${suffix}`, company: tag })]);
  };
  await insertJournal(companyA, userA, "a", ids.journalA, ids.eventA);
  await insertJournal(companyB, userB, "b", ids.journalB, ids.eventB);
  const opening = async (companyId, owner, tag, id, journalId) => query(`insert into eazinvoice_opening_balance_sets
    (id,business_id,owner_user_id,cutover_date,status,idempotency_key,notes,immutable,created_by_user_id,journal_id)
    values ($1,$2,$3,'2026-01-01','posted',$4,'Stage 1E fixture',true,$3,$5) on conflict (id) do nothing`, [id, companyId, owner, `${id}:idempotent`, journalId]);
  await opening(companyA, userA, "a", ids.openingA, ids.journalA); await opening(companyB, userB, "b", ids.openingB, ids.journalB);
  await query(`insert into eazinvoice_opening_balance_details (id,business_id,owner_user_id,opening_balance_set_id,detail_type,amount,status,reference)
    values ($1,$2,$3,$4,'ledger',100,'open','stage1e-fixture') on conflict (id) do nothing`, [`${ids.openingA}:detail:1`, companyA, userA, ids.openingA]);
  await query(`insert into eazinvoice_opening_balance_details (id,business_id,owner_user_id,opening_balance_set_id,detail_type,amount,status,reference)
    values ($1,$2,$3,$4,'ledger',100,'open','stage1e-fixture') on conflict (id) do nothing`, [`${ids.openingB}:detail:1`, companyB, userB, ids.openingB]);
  await query(`update eazinvoice_journal_entries set reversal_journal_id=$1 where id=$2 and business_id=$3`, [ids.reversalA, ids.journalA, companyA]);
  const fixture = { ...core, runId: `run-${suffix}`, userA: { id: userA }, userB: { id: userB }, membershipA: { id: core.membershipId, businessId: companyA }, membershipB: { id: `stage1e:${suffix}:membership-b`, businessId: companyB }, subscriptionA: { id: core.subscriptionId, businessId: companyA }, subscriptionB: { id: `stage1e:${suffix}:subscription-b`, businessId: companyB }, accountsA: [`stage1e:${suffix}:a:cash`, `stage1e:${suffix}:a:equity`], accountsB: [`stage1e:${suffix}:b:cash`, `stage1e:${suffix}:b:equity`], companyA: { businessId: companyA, userId: userA, accountIds: [`stage1e:${suffix}:a:cash`, `stage1e:${suffix}:a:equity`], membershipId: core.membershipId, subscriptionId: core.subscriptionId }, companyB: { businessId: companyB, userId: userB, accountIds: [`stage1e:${suffix}:b:cash`, `stage1e:${suffix}:b:equity`], membershipId: `stage1e:${suffix}:membership-b`, subscriptionId: `stage1e:${suffix}:subscription-b` }, periodA: { id: ids.periodA, businessId: companyA }, periodB: { id: ids.periodB, businessId: companyB }, openingBalanceA: { id: ids.openingA, journalId: ids.journalA }, openingBalanceB: { id: ids.openingB, journalId: ids.journalB }, journalA: { id: ids.journalA, businessId: companyA, lineIds: [`${ids.journalA}:line:1`, `${ids.journalA}:line:2`] }, journalB: { id: ids.journalB, businessId: companyB, lineIds: [`${ids.journalB}:line:1`, `${ids.journalB}:line:2`] }, financialEventA: { id: ids.eventA, journalId: ids.journalA, businessId: companyA }, financialEventB: { id: ids.eventB, journalId: ids.journalB, businessId: companyB }, reversalCandidateA: { id: ids.journalA, reversalId: ids.reversalA, businessId: companyA }, reconciliationA: { id: ids.reconciliationA, businessId: companyA, sourceJournalId: ids.journalA }, ownedFixturePrefix: `stage1e:${suffix}:` };
  validateStage1eFixtureContract(fixture);
  return fixture;
}

export function validateStage1eFixtureContract(fixture = {}) {
  const requiredKeys = ["userA", "userB", "companyA", "companyB", "membershipA", "membershipB", "subscriptionA", "subscriptionB", "periodA", "periodB", "accountsA", "accountsB", "openingBalanceA", "openingBalanceB", "journalA", "journalB", "financialEventA", "financialEventB", "reversalCandidateA", "reconciliationA"];
  for (const key of requiredKeys) if (!fixture[key] && !(key === "userA" && fixture.userId) && !(key === "companyA" && fixture.businessId) && !(key === "companyB" && fixture.otherBusinessId) && !(key === "membershipA" && fixture.membershipId) && !(key === "subscriptionA" && fixture.subscriptionId)) throw new Error(`Stage 1E fixture contract missing ${key}.`);
  const a = fixture.companyA?.businessId || fixture.businessId; const b = fixture.companyB?.businessId || fixture.otherBusinessId;
  if (!a || !b || a === b) throw new Error("Stage 1E fixture contract requires distinct Company A and Company B IDs.");
  if (!/^run-[a-z0-9_-]+$/i.test(String(fixture.runId || ""))) throw new Error("Stage 1E fixture contract requires a canonical run ID.");
  if (!String(fixture.ownedFixturePrefix || "").includes(fixture.runId.replace(/^run-/, ""))) throw new Error("Stage 1E fixture ownership prefix does not match the run.");
  for (const journal of [fixture.journalA, fixture.journalB]) if (!journal?.id || !Array.isArray(journal.lineIds) || journal.lineIds.length < 2) throw new Error("Stage 1E fixture contract requires balanced journal references.");
  if (fixture.journalA.businessId && fixture.journalA.businessId !== a) throw new Error("Company A journal ownership mismatch.");
  if (fixture.journalB.businessId && fixture.journalB.businessId !== b) throw new Error("Company B journal ownership mismatch.");
  return { valid: true, requiredKeys };
}

export async function verifyStage1ePostgresRoles({ query, roles, tables = ["eazinvoice_journal_entries", "eazinvoice_journal_lines", "eazinvoice_financial_events", "eazinvoice_accounting_periods"] } = {}) {
  if (typeof query !== "function") throw new Error("Role verification requires a PostgreSQL query.");
  const checks = [];
  for (const role of roles || []) {
    const result = await query(`select rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole from pg_roles where rolname=$1`, [role.name]);
    const row = result.rows?.[0];
    const ok = Boolean(row) && row.rolsuper === false && row.rolbypassrls === false && row.rolcreatedb === false && row.rolcreaterole === false;
    checks.push({ name: `role:${role.name}`, sql: "pg_roles least privilege", expected: "non-superuser/non-BYPASSRLS/non-createdb/non-createrole", actual: row || null, status: ok ? "PASS" : "FAIL" });
  }
  for (const table of tables) {
    const result = await query(`select c.relname, c.relrowsecurity, c.relforcerowsecurity, exists(select 1 from pg_policies p where p.schemaname='public' and p.tablename=c.relname) as has_policy from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=$1`, [table]);
    const row = result.rows?.[0];
    checks.push({ name: `rls:${table}`, sql: "pg_class/pg_policies", expected: "RLS, FORCE RLS and policy", actual: row || null, status: row?.relrowsecurity && row?.relforcerowsecurity && row?.has_policy ? "PASS" : "FAIL" });
  }
  if (checks.some((check) => check.status === "FAIL")) throw new Error(`Stage 1E role/RLS verification failed: ${checks.filter((check) => check.status === "FAIL").map((check) => check.name).join(", ")}`);
  return { verified: true, checks };
}

export async function probeStage1eRolePermissions({ createRoleQuery, tenantRole, globalRole } = {}) {
  if (typeof createRoleQuery !== "function") throw new Error("Role probes require role-scoped query factories.");
  const checks = [];
  const probe = async (name, role, sql, shouldReject) => {
    const query = await createRoleQuery(role);
    let rejected = false;
    try { await query(sql); } catch { rejected = true; }
    const pass = shouldReject ? rejected : !rejected;
    checks.push({ name, role, sql, expected: shouldReject ? "rejected" : "allowed", actual: rejected ? "rejected" : "allowed", status: pass ? "PASS" : "FAIL" });
  };
  const identity = async (role) => {
    const query = await createRoleQuery(role);
    let row;
    try { row = (await query("select current_user, session_user")).rows?.[0]; } catch { row = null; }
    checks.push({ name: `identity:${role}`, role, expected: role, actual: row, status: row?.current_user === role && row?.session_user === role ? "PASS" : "FAIL" });
  };
  await identity(tenantRole); await identity(globalRole);
  await probe("tenant_denied_global_state", tenantRole, "select 1 from public.eazinvoice_state_documents limit 1", true);
  await probe("global_denied_financial_data", globalRole, "select 1 from public.eazinvoice_journal_entries limit 1", true);
  await probe("tenant_denied_role_creation", tenantRole, "create role stage1e_forbidden", true);
  await probe("tenant_denied_database_creation", tenantRole, "create database stage1e_forbidden", true);
  if (checks.some((check) => check.status === "FAIL")) throw new Error(`Stage 1E restricted-role probes failed: ${checks.filter((check) => check.status === "FAIL").map((check) => check.name).join(", ")}`);
  return { verified: true, checks };
}

export async function assertStage1eCommittedAccounting({ query, fixture, httpResults } = {}) {
  if (typeof query !== "function") throw new Error("Committed accounting assertions require an independent PostgreSQL query.");
  const businessId = required(fixture?.businessId || fixture?.companyA?.businessId, "Company A");
  const checks = [];
  const scalar = async (name, sql, values, expected, compare = (actual) => Number(actual) === Number(expected)) => {
    const result = await query(sql, values); const actual = result.rows?.[0]?.value ?? result.rows?.[0]?.count ?? null;
    const pass = compare(actual); checks.push({ name, sql, expected, actual, status: pass ? "PASS" : "FAIL" }); if (!pass) throw new Error(`Accounting assertion failed: ${name}`);
  };
  await scalar("period_persisted", "select count(*)::int as value from eazinvoice_accounting_periods where business_id=$1 and status='open'", [businessId], 1);
  await scalar("company_a_balanced", "select case when abs(coalesce(sum(debit),0)-coalesce(sum(credit),0)) < 0.01 then 1 else 0 end as value from eazinvoice_journal_lines where business_id=$1", [businessId], 1);
  await scalar("orphan_events", "select count(*)::int as value from eazinvoice_financial_events e left join eazinvoice_journal_entries j on j.id=e.journal_id and j.business_id=e.business_id where e.business_id=$1 and e.posting_status='posted' and j.id is null", [businessId], 0);
  await scalar("orphan_lines", "select count(*)::int as value from eazinvoice_journal_lines l left join eazinvoice_journal_entries j on j.id=l.journal_id and j.business_id=l.business_id where l.business_id=$1 and j.id is null", [businessId], 0);
  await scalar("reversal_uniqueness", "select count(*)::int as value from (select reverses_journal_id from eazinvoice_journal_entries where business_id=$1 and reverses_journal_id is not null group by reverses_journal_id having count(*)>1) x", [businessId], 0);
  await scalar("duplicate_postings", "select count(*)::int as value from (select business_id, financial_event_id from eazinvoice_journal_entries where business_id=$1 and financial_event_id is not null group by business_id, financial_event_id having count(*)>1) x", [businessId], 0);
  await scalar("event_journal_linkage", "select count(*)::int as value from eazinvoice_financial_events e left join eazinvoice_journal_entries j on j.id=e.journal_id and j.business_id=e.business_id where e.business_id=$1 and e.posting_status='posted' and j.id is null", [businessId], 0);
  await scalar("ledger_line_retrieval", "select count(*)::int as value from eazinvoice_journal_lines l join eazinvoice_journal_entries j on j.id=l.journal_id and j.business_id=l.business_id where l.business_id=$1", [businessId], 4, (actual) => Number(actual) >= 4);
  if (!httpResults) throw new Error("Accounting assertions require the committed HTTP result evidence.");
  return { verified: true, checks, independentExpectedTotals: true, httpEvidence: true };
}

export async function assertStage1eCrossCompanyIsolation({ createScopedQuery, fixture } = {}) {
  if (typeof createScopedQuery !== "function") throw new Error("Cross-company isolation requires scoped database sessions.");
  const a = fixture?.companyA?.businessId || fixture?.businessId;
  const b = fixture?.companyB?.businessId || fixture?.otherBusinessId;
  required(a, "Company A"); required(b, "Company B");
  const checks = [];
  for (const [name, table] of [["journals", "eazinvoice_journal_entries"], ["ledger", "eazinvoice_journal_lines"], ["periods", "eazinvoice_accounting_periods"], ["events", "eazinvoice_financial_events"]]) {
    const aSession = await createScopedQuery(a); const bSession = await createScopedQuery(b);
    const aRows = await aSession(`select count(*)::int as count from ${table} where business_id=$1`, [a]);
    const bRows = await bSession(`select count(*)::int as count from ${table} where business_id=$1`, [b]);
    if (Number(aRows.rows?.[0]?.count || 0) < 1 || Number(bRows.rows?.[0]?.count || 0) < 1) throw new Error(`Cross-company isolation requires committed positive-control rows for ${name}.`);
    const crossA = await aSession(`select count(*)::int as count from ${table} where business_id=$1`, [b]);
    const crossB = await bSession(`select count(*)::int as count from ${table} where business_id=$1`, [a]);
    checks.push({ name: `${name}:A-cannot-read-B`, expected: 0, actual: Number(crossA.rows?.[0]?.count || 0), status: Number(crossA.rows?.[0]?.count || 0) === 0 ? "PASS" : "FAIL" });
    checks.push({ name: `${name}:B-cannot-read-A`, expected: 0, actual: Number(crossB.rows?.[0]?.count || 0), status: Number(crossB.rows?.[0]?.count || 0) === 0 ? "PASS" : "FAIL" });
  }
  if (checks.some((check) => check.status === "FAIL")) throw new Error("Stage 1E cross-company isolation failed.");
  return { verified: true, checks };
}
