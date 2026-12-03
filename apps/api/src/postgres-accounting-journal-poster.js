import { createJournalEntryInTransaction } from "./postgres-accounting.js";

function required(value, name) {
  const result = String(value || "").trim();
  if (!result) throw new Error(`${name} is required.`);
  return result;
}

export async function postCustomerCompensatingJournal({ client, businessId, actorUserId, sourceType, sourceId, originalSourceId, amount, currency = "INR" } = {}) {
  if (!client || typeof client.query !== "function") throw new Error("A caller-owned PostgreSQL client is required.");
  const company = await client.query("select owner_user_id from public.eazinvoice_business_profiles where id = $1", [required(businessId, "businessId")]);
  const ownerUserId = String(company.rows[0]?.owner_user_id || actorUserId || "").trim();
  if (!ownerUserId) throw new Error("Company accounting owner is required for journal posting.");
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) throw new Error("Journal amount must be greater than zero.");
  const original = await client.query("select id from public.eazinvoice_journal_entries where business_id = $1 and source_type in ('customer_payment','customer_receipt','customer_refund') and source_id = $2 order by created_at desc limit 1", [businessId, originalSourceId || sourceId]);
  const journal = await createJournalEntryInTransaction(
    client,
    { id: actorUserId },
    {
      companyId: businessId,
      workspaceOwnerUserId: ownerUserId,
      currency,
      journalDate: new Date().toISOString().slice(0, 10),
      narration: sourceType === "customer_refund" ? `Customer refund ${sourceId}` : `Customer payment reversal ${sourceId}`,
      lines: [
        { accountId: `${ownerUserId}:${businessId}:1100`, debit: value, description: "Accounts receivable restored" },
        { accountId: `${ownerUserId}:${businessId}:1110`, credit: value, description: "Bank / payment clearing reduced" },
      ],
    },
    { client, companyId: businessId, workspaceOwnerUserId: ownerUserId, authorizedTransaction: true },
  );
  if (original.rows[0]?.id) {
    await client.query("update public.eazinvoice_journal_entries set reverses_journal_id = $1 where id = $2 and business_id = $3", [original.rows[0].id, journal.id, businessId]);
    await client.query("update public.eazinvoice_financial_events set metadata = metadata || $1::jsonb where journal_id = $2 and business_id = $3", [JSON.stringify({ reversesJournalId: original.rows[0].id, sourceType, sourceId }), journal.id, businessId]);
  }
  return journal;
}
