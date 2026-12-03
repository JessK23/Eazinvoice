function required(value, label) { const v = String(value || "").trim(); if (!v) throw new Error(`${label} is required.`); return v; }
function responseOk(response, expected, label) { if (!response || response.status !== expected) throw new Error(`${label} expected HTTP ${expected}, received ${response?.status}`); return response.payload; }

export async function createStage1eAccountingFixtures({ query, runId, companyA, companyB, userId } = {}) {
  if (typeof query !== "function") throw new Error("Accounting fixture handler requires an explicit setup query.");
  const suffix = required(runId, "Run ID").replace(/^run-/, "");
  const a = required(companyA, "Company A"); const b = required(companyB, "Company B"); const user = required(userId, "User ID");
  const periodId = `stage1e:${suffix}:period`;
  const accountIds = [`stage1e:${suffix}:cash`, `stage1e:${suffix}:equity`];
  await query(`insert into eazinvoice_accounting_periods (id,business_id,owner_user_id,financial_year,period_type,period_key,start_date,end_date,status,notes) values ($1,$2,$3,$4,'year',$5,$6,$7,'open',$8) on conflict (id) do nothing`, [periodId, a, user, "2026", `stage1e-${suffix}`, "2026-01-01", "2026-12-31", `Stage 1E ${suffix}`]);
  await query(`insert into eazinvoice_ledger_accounts (id,owner_user_id,company_id,business_id,account_code,account_name,account_type,normal_balance,system_account,status) values ($1,$2,$3,$3,'ST1CASH','Stage 1E Cash','asset','debit',false,'active'),($4,$2,$3,$3,'ST1EQ','Stage 1E Equity','equity','credit',false,'active') on conflict (id) do nothing`, [accountIds[0], user, a, accountIds[1]]);
  return { runId, userId: user, businessId: a, otherBusinessId: b, periodId, accountIds, ownedFixturePrefix: `stage1e:${suffix}:` };
}

export async function executeStage1eAccountingHttp({ request, fixture, token, cases } = {}) {
  if (typeof request !== "function") throw new Error("Accounting HTTP handler requires the real authenticated request function.");
  if (!Array.isArray(cases) || cases.length !== 10 || new Set(cases).size !== 10) throw new Error("Stage 1E accounting case matrix is incomplete or non-canonical.");
  const auth = token || required(fixture?.token, "Authenticated token");
  const headers = { authorization: `Bearer ${auth}`, "content-type": "application/json" };
  const q = (path) => request(path, { headers });
  const post = (path, body) => request(path, { method: "POST", headers, body: JSON.stringify(body) });
  const body = { businessId: fixture.businessId, workspaceOwnerUserId: fixture.userId, periodType: "year", periodKey: `stage1e-${fixture.runId.replace(/^run-/, "")}`, financialYear: "2026", startDate: "2026-01-01", endDate: "2026-12-31" };
  const results = {};
  results["accounting-period-create"] = responseOk(await post("/accounting/periods", body), 201, "period creation");
  results["opening-balance-post"] = responseOk(await post("/accounting/opening-balances", { businessId: fixture.businessId, workspaceOwnerUserId: fixture.userId, cutoverDate: "2026-01-01", entries: [{ accountId: fixture.accountIds[0], debit: 100, amount: 100 }, { accountId: fixture.accountIds[1], credit: 100, amount: 100 }] }), 201, "opening balance");
  results["journal-post"] = responseOk(await post("/accounting/journals", { businessId: fixture.businessId, workspaceOwnerUserId: fixture.userId, journalDate: "2026-01-02", journalNumber: `ST1E-${fixture.runId}`, narration: "Stage 1E journal", lines: [{ accountId: fixture.accountIds[0], debit: 25, credit: 0 }, { accountId: fixture.accountIds[1], debit: 0, credit: 25 }] }), 201, "journal posting");
  fixture.journalId = results["journal-post"].id;
  results["journal-retrieve"] = responseOk(await q(`/accounting/journals?businessId=${encodeURIComponent(fixture.businessId)}`), 200, "journal retrieval");
  results["journal-lines"] = results["journal-retrieve"];
  results["ledger-retrieve"] = responseOk(await q(`/accounting/ledger-transactions?businessId=${encodeURIComponent(fixture.businessId)}`), 200, "ledger retrieval");
  results["trial-balance"] = responseOk(await q(`/accounting/trial-balance?businessId=${encodeURIComponent(fixture.businessId)}`), 200, "trial balance");
  results["journal-reversal"] = responseOk(await post("/accounting/journals/reverse", { businessId: fixture.businessId, journalId: results["journal-post"].id, reversalDate: "2026-01-03", idempotencyKey: `stage1e-reversal:${fixture.runId}` }), 201, "journal reversal");
  results["duplicate-reversal"] = await post("/accounting/journals/reverse", { businessId: fixture.businessId, journalId: results["journal-post"].id, reversalDate: "2026-01-03", idempotencyKey: `stage1e-reversal:${fixture.runId}` });
  if (![200, 201].includes(results["duplicate-reversal"].status)) throw new Error(`reversal idempotency expected replay, received HTTP ${results["duplicate-reversal"].status}`);
  results["accounting-reconciliation"] = responseOk(await q(`/accounting/reconciliation?businessId=${encodeURIComponent(fixture.businessId)}`), 200, "reconciliation");
  return { fixture, results };
}

export async function assertStage1ePostgres({ query, fixture, httpResults } = {}) {
  if (typeof query !== "function") throw new Error("PostgreSQL assertion handler requires a separate restricted query.");
  const checks = [];
  const count = async (name, sql, values, expected) => { const result = await query(sql, values); const actual = Number(result.rows?.[0]?.count || 0); checks.push({ name, status: actual === expected ? "PASS" : "FAIL", expected, actual }); };
  await count("company_a_journals", "select count(*)::int as count from eazinvoice_journal_entries where business_id = $1", [fixture.businessId], 3);
  await count("company_b_journals_visible_to_a", "select count(*)::int as count from eazinvoice_journal_entries where business_id = $1", [fixture.otherBusinessId], 0);
  await count("financial_events_with_journals", "select count(*)::int as count from eazinvoice_financial_events e left join eazinvoice_journal_entries j on j.id=e.journal_id and j.business_id=e.business_id where e.business_id=$1 and e.posting_status='posted' and j.id is null", [fixture.businessId], 0);
  const totals = await query("select coalesce(sum(debit),0)::numeric as debit, coalesce(sum(credit),0)::numeric as credit from eazinvoice_journal_lines where business_id=$1", [fixture.businessId]);
  const debit = Number(totals.rows[0].debit); const credit = Number(totals.rows[0].credit); checks.push({ name: "journal_lines_balance", status: Math.abs(debit - credit) < 0.01 ? "PASS" : "FAIL", expected: debit, actual: credit });
  if (checks.some((check) => check.status === "FAIL")) throw new Error(`Stage 1E PostgreSQL assertions failed: ${checks.filter((check) => check.status === "FAIL").map((check) => check.name).join(", ")}`);
  return { checks, httpEvidence: Boolean(httpResults) };
}

export async function runStage1eConcurrencyRollback({ request, query, fixture, token } = {}) {
  if (typeof request !== "function" || typeof query !== "function") throw new Error("Concurrency/rollback handler requires independent HTTP and PostgreSQL sessions.");
  if (typeof request.createIndependentSession !== "function") throw new Error("Concurrency testing requires request.createIndependentSession().");
  if (typeof query.createIndependentSession !== "function") throw new Error("Concurrency testing requires query.createIndependentSession().");
  if (typeof query.runRollbackScenario !== "function") throw new Error("Rollback testing requires query.runRollbackScenario().");
  const headers = { authorization: `Bearer ${required(token || fixture.token, "Authenticated token")}`, "content-type": "application/json" };
  const payload = { businessId: fixture.businessId, journalId: fixture.journalId, reversalDate: "2026-01-04", idempotencyKey: `stage1e-concurrent:${fixture.runId}` };
  const sessions = await Promise.all([request.createIndependentSession(), request.createIndependentSession()]);
  if (sessions[0] === sessions[1]) throw new Error("Concurrency sessions must be distinct.");
  const responses = await Promise.all(sessions.map((session) => session("/accounting/journals/reverse", { method: "POST", headers, body: JSON.stringify(payload) })));
  const assertionSession = await query.createIndependentSession();
  const committed = await assertionSession("select count(*)::int as count from eazinvoice_journal_entries where business_id=$1 and reverses_journal_id=$2", [fixture.businessId, fixture.journalId]);
  if (Number(committed.rows[0].count) !== 1) throw new Error("Concurrent reversal did not commit exactly one reversal.");
  const rollback = await query.runRollbackScenario({ fixture });
  if (!rollback || rollback.verified !== true || rollback.partialRecords !== 0) throw new Error("Rollback verification did not prove absence of partial records.");
  return { responses: responses.map((response) => response.status), committedReversals: 1, concurrencySessions: 2, rollback };
}
