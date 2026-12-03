function requiredContext(options = {}) {
  const businessId = String(options.businessId || options.companyId || "").trim();
  const userId = String(options.actorUserId || options.userId || options.workspaceOwnerUserId || "").trim();
  if (!businessId || !userId) throw new Error("Authorized company context is required.");
  if (!options.companyDataPlane) throw new Error("PostgreSQL company data plane is required.");
  return { businessId, userId };
}

function periodId(businessId, periodType, periodKey) {
  return `period:${businessId}:${periodType}:${periodKey}`;
}

function publicPeriod(row) {
  return {
    id: row.id,
    businessId: row.business_id,
    ownerUserId: row.owner_user_id,
    financialYear: row.financial_year,
    periodType: row.period_type,
    periodKey: row.period_key,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    notes: row.notes || "",
  };
}

function publicOpening(row, details = []) {
  return {
    id: row.id,
    businessId: row.business_id,
    cutoverDate: row.cutover_date,
    status: row.status,
    idempotencyKey: row.idempotency_key,
    notes: row.notes || "",
    immutable: Boolean(row.immutable),
    journalId: row.journal_id,
    details,
  };
}

export async function listAccountingPeriodsPostgres(options = {}) {
  const { businessId } = requiredContext(options);
  return options.companyDataPlane.transaction({ businessId, userId: options.actorUserId, permission: "accounting:read" }, async (client) => {
    const result = await client.query(
      `select id, business_id, owner_user_id, financial_year, period_type, period_key,
              start_date, end_date, status, notes
         from eazinvoice_accounting_periods
        where business_id = $1
        order by start_date, period_key`,
      [businessId],
    );
    return result.rows.map(publicPeriod);
  });
}

export async function getOrCreateAccountingPeriodPostgres(input = {}, options = {}) {
  const { businessId, userId } = requiredContext({ ...options, actorUserId: options.actorUserId || input.actorUserId });
  const periodType = String(input.periodType || "month").trim().toLowerCase();
  const periodKey = String(input.periodKey || input.financialYear || "").trim();
  const startDate = String(input.startDate || "").slice(0, 10);
  const endDate = String(input.endDate || "").slice(0, 10);
  const financialYear = String(input.financialYear || periodKey).trim();
  if (!periodKey || !startDate || !endDate || endDate < startDate) throw new Error("A valid accounting period is required.");
  return options.companyDataPlane.transaction({ businessId, userId, permission: "accounting:write" }, async (client) => {
    const id = periodId(businessId, periodType, periodKey);
    const result = await client.query(
      `insert into eazinvoice_accounting_periods
        (id, business_id, owner_user_id, financial_year, period_type, period_key, start_date, end_date, status, notes, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,'open',$9,now())
       on conflict (business_id, period_type, period_key) do update
         set start_date = excluded.start_date, end_date = excluded.end_date,
             financial_year = excluded.financial_year, notes = excluded.notes, updated_at = now()
       returning id, business_id, owner_user_id, financial_year, period_type, period_key, start_date, end_date, status, notes`,
      [id, businessId, userId, financialYear, periodType, periodKey, startDate, endDate, input.notes || null],
    );
    return publicPeriod(result.rows[0]);
  });
}

export async function changeAccountingPeriodStatusPostgres(input = {}, options = {}) {
  const { businessId, userId } = requiredContext({ ...options, actorUserId: options.actorUserId || input.actorUserId });
  const action = String(input.action || input.status || "").trim().toLowerCase();
  const nextStatus = action === "reopen" ? "open" : action === "close" ? "closed" : action === "lock" ? "locked" : "";
  if (!nextStatus) throw new Error("Unsupported accounting-period status transition.");
  return options.companyDataPlane.transaction({ businessId, userId, permission: "accounting:write" }, async (client) => {
    const result = await client.query(
      `update eazinvoice_accounting_periods
          set status = $1, updated_at = now(),
              closed_at = case when $1 = 'closed' then now() else closed_at end,
              closed_by_user_id = case when $1 = 'closed' then $2 else closed_by_user_id end,
              reopened_at = case when $1 = 'open' then now() else reopened_at end,
              reopened_by_user_id = case when $1 = 'open' then $2 else reopened_by_user_id end
        where id = $3 and business_id = $4
        returning id, business_id, owner_user_id, financial_year, period_type, period_key, start_date, end_date, status, notes`,
      [nextStatus, userId, input.periodId, businessId],
    );
    if (!result.rows[0]) throw new Error("Accounting period not found in this company.");
    await client.query(
      `insert into eazinvoice_accounting_period_history
        (id, business_id, accounting_period_id, action, next_status, actor_user_id, reason, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,now())`,
      [`period-history:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`, businessId, input.periodId, action, nextStatus, userId, input.reason || null],
    );
    return publicPeriod(result.rows[0]);
  });
}

export async function listOpeningBalanceSetsPostgres(options = {}) {
  const { businessId } = requiredContext(options);
  return options.companyDataPlane.transaction({ businessId, userId: options.actorUserId, permission: "accounting:read" }, async (client) => {
    const sets = await client.query(
      `select id, business_id, cutover_date, status, idempotency_key, notes, immutable, journal_id
         from eazinvoice_opening_balance_sets where business_id = $1 order by cutover_date desc`,
      [businessId],
    );
    const output = [];
    for (const row of sets.rows) {
      const details = await client.query(
        `select id, detail_type, customer_id, vendor_id, amount, due_date, reference, status
           from eazinvoice_opening_balance_details where business_id = $1 and opening_balance_set_id = $2 order by id`,
        [businessId, row.id],
      );
      output.push(publicOpening(row, details.rows));
    }
    return output;
  });
}
import { createJournalEntryInTransaction } from "./postgres-accounting.js";


export async function getAccountingPeriodReadinessPostgres(input = {}, options = {}) {
  const { businessId, userId } = requiredContext({ ...options, actorUserId: options.actorUserId || input.actorUserId });
  const accountingDate = String(input.accountingDate || input.date || "").slice(0, 10);
  if (!accountingDate) throw new Error("Accounting date is required.");
  return options.companyDataPlane.transaction({ businessId, userId, permission: "accounting:read" }, async (client) => {
    const result = await client.query(
      `select id, status, start_date, end_date, period_key
         from eazinvoice_accounting_periods
        where business_id = $1 and start_date <= $2::date and end_date >= $2::date
        order by start_date desc limit 1 for update`,
      [businessId, accountingDate],
    );
    const period = result.rows[0];
    if (!period) return { ready: false, businessId, accountingDate, reason: "accounting_period_not_found" };
    const ready = period.status === "open";
    return { ready, businessId, accountingDate, period: publicPeriod({ ...period, business_id: businessId, period_type: "period", financial_year: period.period_key, owner_user_id: userId }), reason: ready ? null : `period_${period.status}` };
  });
}

export async function createOpeningBalanceSetPostgres(input = {}, options = {}) {
  const { businessId, userId } = requiredContext({ ...options, actorUserId: options.actorUserId || input.actorUserId });
  const cutoverDate = String(input.cutoverDate || input.date || "").slice(0, 10);
  const entries = Array.isArray(input.entries) ? input.entries : Array.isArray(input.details) ? input.details : [];
  if (!cutoverDate || entries.length < 2) throw new Error("Opening balances require a cutover date and at least two entries.");
  const debit = entries.reduce((sum, entry) => sum + Number(entry.debit || 0), 0);
  const credit = entries.reduce((sum, entry) => sum + Number(entry.credit || 0), 0);
  if (debit <= 0 || Math.abs(debit - credit) > 0.01) throw new Error("Opening-balance debit and credit totals must match.");
  return options.companyDataPlane.transaction({ businessId, userId, permission: "accounting:write" }, async (client) => {
    const duplicate = await client.query(
      `select id from eazinvoice_opening_balance_sets where business_id = $1 and cutover_date = $2 and status <> 'cancelled' for update`,
      [businessId, cutoverDate],
    );
    if (duplicate.rows[0]) throw new Error("Opening balances are already initialized for this cutover date.");
    const period = await client.query(
      `select id, status from eazinvoice_accounting_periods where business_id = $1 and start_date <= $2::date and end_date >= $2::date for update`,
      [businessId, cutoverDate],
    );
    if (!period.rows[0] || period.rows[0].status !== "open") throw new Error("Opening-balance cutover period is not open.");
    const setId = `opening:${businessId}:${cutoverDate}`;
    const set = await client.query(
      `insert into eazinvoice_opening_balance_sets
        (id, business_id, owner_user_id, cutover_date, status, idempotency_key, notes, immutable, created_by_user_id)
       values ($1,$2,$3,$4,'posted',$5,$6,true,$3) returning id,business_id,cutover_date,status,idempotency_key,notes,immutable,journal_id`,
      [setId, businessId, userId, cutoverDate, input.idempotencyKey || setId, input.notes || null],
    );
    const accountLines = entries.map((entry) => ({ accountId: entry.accountId || entry.account_id, debit: Number(entry.debit || 0), credit: Number(entry.credit || 0), description: entry.description || "Opening balance" }));
    const journal = await createJournalEntryInTransaction(client, { id: userId }, {
      businessId,
      journalDate: cutoverDate,
      journalNumber: input.journalNumber || `OB-${cutoverDate}`,
      narration: input.notes || "Opening balance",
      lines: accountLines,
    }, { companyId: businessId, workspaceOwnerUserId: userId, actorUserId: userId, authorizedTransaction: true, client });
    await client.query("update eazinvoice_opening_balance_sets set journal_id = $1 where id = $2 and business_id = $3", [journal.id, setId, businessId]);
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index];
      await client.query(
        `insert into eazinvoice_opening_balance_details
          (id,business_id,owner_user_id,opening_balance_set_id,detail_type,customer_id,vendor_id,amount,due_date,reference,status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'open')`,
        [`${setId}:detail:${index + 1}`, businessId, userId, setId, entry.detailType || "ledger", entry.customerId || null, entry.vendorId || null, Number(entry.amount || entry.debit || entry.credit || 0), entry.dueDate || null, entry.reference || null],
      );
    }
    return publicOpening({ ...set.rows[0], journal_id: journal.id });
  });
}
