import { createJournalEntryInTransaction } from "./postgres-accounting.js";

function context(options = {}) {
  const businessId = String(options.businessId || options.companyId || "").trim();
  const userId = String(options.actorUserId || options.userId || "").trim();
  if (!businessId || !userId || !options.companyDataPlane) throw new Error("Authorized company data-plane context is required.");
  return { businessId, userId };
}

function money(value) { return Math.round(Number(value || 0) * 100) / 100; }

export async function reversePostgresJournal(input = {}, options = {}) {
  const { businessId, userId } = context(options);
  const originalId = String(input.journalId || input.originalJournalId || "").trim();
  const reversalDate = String(input.reversalDate || input.date || "").slice(0, 10);
  const idempotencyKey = String(input.idempotencyKey || `journal-reversal:${originalId}`).trim();
  if (!originalId || !reversalDate || !idempotencyKey) throw new Error("Original journal, reversal date and idempotency key are required.");
  return options.companyDataPlane.transaction({ businessId, userId, permission: "accounting:write" }, async (client) => {
    const originalResult = await client.query(
      `select id, journal_number, journal_date, narration, status, currency, business_id
         from eazinvoice_journal_entries where id = $1 and business_id = $2 for update`,
      [originalId, businessId],
    );
    const original = originalResult.rows[0];
    if (!original || original.status !== "posted") throw new Error("Only an authorized posted journal can be reversed.");
    const existing = await client.query(
      `select id, financial_event_id, reversal_journal_id from eazinvoice_journal_entries
        where business_id = $1 and reverses_journal_id = $2 for update`,
      [businessId, originalId],
    );
    if (existing.rows[0]) return { ...existing.rows[0], idempotent: true };
    const lines = await client.query(
      `select account_id, description, debit, credit from eazinvoice_journal_lines
        where journal_id = $1 and business_id = $2 order by line_index`,
      [originalId, businessId],
    );
    if (lines.rows.length < 2) throw new Error("Original journal has no reversible lines.");
    const reversal = await createJournalEntryInTransaction(client, { id: userId }, {
      companyId: businessId,
      journalDate: reversalDate,
      journalNumber: input.journalNumber || `REV-${original.journal_number}`,
      narration: input.reason || `Reversal of ${original.journal_number}`,
      currency: original.currency,
      lines: lines.rows.map((line) => ({ accountId: line.account_id, description: `Reversal: ${line.description || ""}`, debit: money(line.credit), credit: money(line.debit) })),
    }, { companyId: businessId, actorUserId: userId, workspaceOwnerUserId: userId, authorizedTransaction: true, client });
    await client.query(
      `update eazinvoice_journal_entries
          set reverses_journal_id = $1, source_type = 'journal_reversal', source_id = $2,
              immutable = true, updated_at = now()
        where id = $3 and business_id = $4`,
      [originalId, originalId, reversal.id, businessId],
    );
    await client.query(
      `update eazinvoice_journal_entries set reversal_journal_id = $1, updated_at = now()
        where id = $2 and business_id = $3`,
      [reversal.id, originalId, businessId],
    );
    return { ...reversal, reversesJournalId: originalId, idempotent: false };
  });
}

export async function listPostgresLedgerTransactions(input = {}, options = {}) {
  const { businessId, userId } = context(options);
  const limit = Math.min(Math.max(Number(input.limit) || 100, 1), 500);
  const offset = Math.max(Number(input.offset) || 0, 0);
  return options.companyDataPlane.transaction({ businessId, userId, permission: "accounting:read" }, async (client) => {
    const values = [businessId, input.accountId || null, input.from || null, input.to || null, limit, offset];
    const result = await client.query(
      `select j.id as journal_id, j.journal_number, j.journal_date, j.source_type, j.source_id,
              j.reverses_journal_id, l.account_id, l.description, l.debit, l.credit, l.currency
         from eazinvoice_journal_entries j
         join eazinvoice_journal_lines l on l.journal_id = j.id and l.business_id = j.business_id
        where j.business_id = $1 and j.status = 'posted'
          and ($2::text is null or l.account_id = $2)
          and ($3::date is null or j.journal_date >= $3::date)
          and ($4::date is null or j.journal_date <= $4::date)
        order by j.journal_date, j.id, l.line_index
        limit $5 offset $6`,
      values,
    );
    return result.rows.map((row) => ({ journalId: row.journal_id, journalNumber: row.journal_number, postingDate: row.journal_date, sourceType: row.source_type || "", sourceId: row.source_id || "", reversesJournalId: row.reverses_journal_id || null, accountId: row.account_id, description: row.description || "", debit: money(row.debit), credit: money(row.credit), currency: row.currency || "INR" }));
  });
}

export async function reconcilePostgresAccounting(options = {}) {
  const { businessId, userId } = context(options);
  return options.companyDataPlane.transaction({ businessId, userId, permission: "accounting:read" }, async (client) => {
    const checks = [];
    const check = (name, expected, actual, discrepancy = null) => checks.push({ name, status: expected === actual ? "pass" : "fail", expected, actual, discrepancy });
    const orphanEvents = await client.query(`select count(*)::int as count from eazinvoice_financial_events e left join eazinvoice_journal_entries j on j.id = e.journal_id and j.business_id = e.business_id where e.business_id = $1 and e.posting_status = 'posted' and j.id is null`, [businessId]);
    check("posted_events_have_journals", 0, orphanEvents.rows[0].count, "orphan_financial_event");
    const unbalanced = await client.query(`select count(*)::int as count from eazinvoice_journal_entries where business_id = $1 and status = 'posted' and abs(total_debit - total_credit) > 0.01`, [businessId]);
    check("posted_journals_balance", 0, unbalanced.rows[0].count, "unbalanced_journal");
    const orphanLines = await client.query(`select count(*)::int as count from eazinvoice_journal_lines l left join eazinvoice_journal_entries j on j.id = l.journal_id and j.business_id = l.business_id where l.business_id = $1 and j.id is null`, [businessId]);
    check("journal_lines_have_journals", 0, orphanLines.rows[0].count, "orphan_journal_line");
    const totals = await client.query(`select coalesce(sum(debit),0)::numeric as debit, coalesce(sum(credit),0)::numeric as credit from eazinvoice_journal_lines where business_id = $1`, [businessId]);
    check("ledger_debits_equal_credits", money(totals.rows[0].debit), money(totals.rows[0].credit), "ledger_imbalance");
    return { businessId, status: checks.every((item) => item.status === "pass") ? "reconciled" : "failed", checks };
  });
}
