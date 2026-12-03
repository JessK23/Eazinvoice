import { closePostgresPool, withPostgresTransaction } from "../apps/api/src/postgres.js";

const EXPECTED = {
  database: "eazinvoice_test",
  role: "eazinvoice_test_runtime",
  businessId: "biz_0020",
  actorUserId: "usr_0020",
  bankAccountId: "bacc_0013",
  cashAccountId: "bacc_0014",
  bankBalance: 17850,
  cashBalance: 500,
};

function money(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number : 0;
}

async function inspect() {
  return withPostgresTransaction(async (client) => {
    const identity = await client.query("select current_database() as database_name, current_user as user_name");
    const bank = await client.query(`
      select b.id, b.ledger_account_id,
             coalesce(sum(jl.debit - jl.credit) filter (where j.status = 'posted'), 0)::numeric as balance
      from eazinvoice_bank_accounts b
      left join eazinvoice_journal_lines jl on jl.business_id = b.business_id and jl.account_id = b.ledger_account_id
      left join eazinvoice_journal_entries j on j.id = jl.journal_id
      where b.id = $1 and b.business_id = $2 and b.status <> 'deleted'
      group by b.id, b.ledger_account_id`, [EXPECTED.bankAccountId, EXPECTED.businessId]);
    const cash = await client.query(`
      select b.id, b.ledger_account_id,
             coalesce(sum(jl.debit - jl.credit) filter (where j.status = 'posted'), 0)::numeric as balance
      from eazinvoice_bank_accounts b
      left join eazinvoice_journal_lines jl on jl.business_id = b.business_id and jl.account_id = b.ledger_account_id
      left join eazinvoice_journal_entries j on j.id = jl.journal_id
      where b.id = $1 and b.business_id = $2 and b.status <> 'deleted'
      group by b.id, b.ledger_account_id`, [EXPECTED.cashAccountId, EXPECTED.businessId]);
    const journals = await client.query("select count(*)::int as count from eazinvoice_journal_entries where business_id = $1", [EXPECTED.businessId]);
    const lines = await client.query("select count(*)::int as count from eazinvoice_journal_lines where business_id = $1", [EXPECTED.businessId]);
    const expenses = await client.query("select count(*)::int as count from eazinvoice_records where business_id = $1 and record_type = 'expenses'", [EXPECTED.businessId]);
    const expenseReversals = await client.query("select count(*)::int as count from eazinvoice_records where business_id = $1 and record_type = 'expenseReversals'", [EXPECTED.businessId]);
    const ownership = await client.query(`
      select id, account_code, business_id
      from eazinvoice_ledger_accounts
      where business_id = $1 and account_code in ('5100')`, [EXPECTED.businessId]);
    const funding = await client.query(`
      select id, account_type, business_id, ledger_account_id
      from eazinvoice_bank_accounts
      where business_id = $1 and id = any($2::text[]) and status <> 'deleted'`, [EXPECTED.businessId, [EXPECTED.bankAccountId, EXPECTED.cashAccountId]]);
    return {
      identity: identity.rows[0] || {},
      balances: { bank: money(bank.rows[0]?.balance), cash: money(cash.rows[0]?.balance) },
      counts: { journals: journals.rows[0]?.count || 0, journalLines: lines.rows[0]?.count || 0, expenses: expenses.rows[0]?.count || 0, expenseReversals: expenseReversals.rows[0]?.count || 0 },
      ownership: { expenseLedgers: ownership.rows, fundingAccounts: funding.rows },
      globalStateVersion: null,
      verificationScope: "tenant-scoped",
    };
  }, { businessId: EXPECTED.businessId, actorUserId: EXPECTED.actorUserId });
}

try {
  const result = await inspect();
  const identityOk = result.identity.database_name === EXPECTED.database && result.identity.user_name === EXPECTED.role;
  const balancesOk = result.balances.bank === EXPECTED.bankBalance && result.balances.cash === EXPECTED.cashBalance;
  const ownershipOk = result.ownership.expenseLedgers.some((row) => row.account_code === "5100" && row.business_id === EXPECTED.businessId)
    && result.ownership.fundingAccounts.length === 2
    && result.ownership.fundingAccounts.every((row) => row.business_id === EXPECTED.businessId);
  if (!identityOk || !balancesOk || !ownershipOk) {
    console.error(JSON.stringify({ pass: false, reason: !ownershipOk ? "tenant-ownership-or-funding-mismatch" : "baseline-mismatch", result }, null, 2));
    process.exitCode = 2;
  } else {
    console.log(JSON.stringify({ pass: true, result, note: "Global state version is intentionally out of scope under forced service-only RLS." }, null, 2));
  }
} finally {
  await closePostgresPool();
}
