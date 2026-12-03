import { withPostgresTransaction } from "./postgres.js";
import { syncCoreTables } from "./postgres-core-sync.js";
import { detectFinancialStateDivergence, syncFinancialTables } from "./postgres-financial-sync.js";

export const STATE_COLLECTIONS = [
  "users",
  "businesses",
  "companies",
  "customers",
  "vendors",
  "vendorBills",
  "expenses",
  "expenseReversals",
  "creditNotes",
  "vendorCredits",
  "paymentReversals",
  "customerRefunds",
  "vendorPaymentReversals",
  "vendorRefunds",
  "bankAccounts",
  "bankStatementImportBatches",
  "bankStatementLines",
  "bankReconciliationMatches",
  "taxRegistrations",
  "complianceRuleSets",
  "transactionComplianceSnapshots",
  "complianceObligations",
  "tdsTransactions",
  "accountingPeriods",
  "accountingPeriodHistory",
  "openingBalanceSets",
  "openingBalanceDetails",
  "financialYears",
  "yearEndCloses",
  "yearEndCloseHistory",
  "invoices",
  "purchaseOrders",
  "payments",
  "paymentAllocations",
  "paymentRequests",
  "providerRecoveryEvents",
  "providerCredentialVersions",
  "providerSettlements",
  "providerTaxDocuments",
  "subscriptions",
  "billingOrders",
  "monetization",
  "reports",
  "documents",
  "aiUsageLogs",
  "teamMembers",
  "approvalRequests",
  "apiKeys",
  "ledgerAccounts",
  "financialEvents",
  "accountingJournals",
  "accountingJournalLines",
  "businessSettings",
  "businessAuditEvents",
];

export const STATE_KEY = "primary";

function clone(value) {
  return JSON.parse(JSON.stringify(value ?? {}));
}

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

export function ownerUserIdForRecord(recordType, record) {
  if (!record || typeof record !== "object") return null;
  if (record.ownerUserId) return record.ownerUserId;
  if (record.userId) return record.userId;
  if (record.adminUserId) return record.adminUserId;
  if (recordType === "users") return record.id || null;
  return null;
}

export function companyIdForRecord(record) {
  if (!record || typeof record !== "object") return null;
  return record.companyId || record.businessId || null;
}

export function businessIdForRecord(record) {
  if (!record || typeof record !== "object") return null;
  return record.businessId || null;
}

export function statusForRecord(record) {
  if (!record || typeof record !== "object") return "active";
  return String(record.status || record.paymentStatus || "active");
}

export function idForRecord(recordType, record, index) {
  if (record && typeof record === "object" && record.id) return String(record.id);
  return `${recordType}_${String(index + 1).padStart(4, "0")}`;
}

const COUNTER_COLLECTIONS = {
  user: "users",
  business: "businesses",
  company: "companies",
  customer: "customers",
  vendor: "vendors",
  vendorBill: "vendorBills",
  expense: "expenses",
  expenseReversal: "expenseReversals",
  creditNote: "creditNotes",
  vendorCredit: "vendorCredits",
  paymentReversal: "paymentReversals",
  customerRefund: "customerRefunds",
  vendorPaymentReversal: "vendorPaymentReversals",
  vendorRefund: "vendorRefunds",
  bankAccount: "bankAccounts",
  bankStatementImportBatch: "bankStatementImportBatches",
  bankStatementLine: "bankStatementLines",
  bankReconciliationMatch: "bankReconciliationMatches",
  taxRegistration: "taxRegistrations",
  complianceRuleSet: "complianceRuleSets",
  transactionComplianceSnapshot: "transactionComplianceSnapshots",
  complianceObligation: "complianceObligations",
  tdsTransaction: "tdsTransactions",
  accountingPeriod: "accountingPeriods",
  accountingPeriodHistory: "accountingPeriodHistory",
  openingBalanceSet: "openingBalanceSets",
  openingBalanceDetail: "openingBalanceDetails",
  financialYear: "financialYears",
  yearEndClose: "yearEndCloses",
  yearEndCloseHistory: "yearEndCloseHistory",
  invoice: "invoices",
  purchaseOrder: "purchaseOrders",
  payment: "payments",
  paymentAllocation: "paymentAllocations",
  paymentRequest: "paymentRequests",
  providerRecoveryEvent: "providerRecoveryEvents",
  providerCredentialVersion: "providerCredentialVersions",
  providerSettlement: "providerSettlements",
  providerTaxDocument: "providerTaxDocuments",
  subscription: "subscriptions",
  billingOrder: "billingOrders",
  monetization: "monetization",
  report: "reports",
  document: "documents",
  aiUsageLog: "aiUsageLogs",
  teamMember: "teamMembers",
  approvalRequest: "approvalRequests",
  apiKey: "apiKeys",
  ledgerAccount: "ledgerAccounts",
  financialEvent: "financialEvents",
  accountingJournal: "accountingJournals",
  businessSetting: "businessSettings",
  businessAuditEvent: "businessAuditEvents",
};

const COUNTER_PREFIXES = {
  user: "usr",
  business: "biz",
  company: "cmp",
  customer: "cus",
  vendor: "ven",
  vendorBill: "vbill",
  expense: "exp",
  expenseReversal: "exprev",
  creditNote: "cn",
  vendorCredit: "vcred",
  paymentReversal: "prev",
  customerRefund: "cref",
  vendorPaymentReversal: "vprev",
  vendorRefund: "vref",
  bankAccount: "bacc",
  bankStatementImportBatch: "bstmt",
  bankStatementLine: "bline",
  bankReconciliationMatch: "bmatch",
  taxRegistration: "taxreg",
  complianceRuleSet: "crule",
  transactionComplianceSnapshot: "csnap",
  complianceObligation: "obl",
  tdsTransaction: "tds",
  accountingPeriod: "aper",
  accountingPeriodHistory: "aph",
  openingBalanceSet: "obs",
  openingBalanceDetail: "obd",
  financialYear: "fy",
  yearEndClose: "yec",
  yearEndCloseHistory: "ych",
  invoice: "inv",
  purchaseOrder: "po",
  payment: "pay",
  paymentAllocation: "palloc",
  paymentRequest: "preq",
  providerRecoveryEvent: "pevt",
  providerCredentialVersion: "pcv",
  providerSettlement: "pset",
  providerTaxDocument: "ptaxdoc",
  subscription: "sub",
  billingOrder: "bill",
  monetization: "mon",
  report: "rep",
  document: "doc",
  aiUsageLog: "ai",
  teamMember: "tm",
  approvalRequest: "apr",
  apiKey: "key",
  ledgerAccount: "acct",
  financialEvent: "fev",
  accountingJournal: "ajrnl",
  businessSetting: "bs",
  businessAuditEvent: "baud",
};

export function deriveCounters(state) {
  const counters = {};
  Object.entries(COUNTER_COLLECTIONS).forEach(([counterName, collectionName]) => {
    const prefix = COUNTER_PREFIXES[counterName];
    let max = 0;
    toArray(state[collectionName]).forEach((record) => {
      const match = String(record?.id || "").match(new RegExp(`^${prefix}_(\\d+)$`));
      if (match) max = Math.max(max, Number(match[1]));
    });
    counters[counterName] = max;
  });
  return counters;
}

export function normalizeStateDocument(state) {
  const normalized = clone(state);
  STATE_COLLECTIONS.forEach((collection) => {
    normalized[collection] = toArray(normalized[collection]);
  });
  normalized.counters = {
    ...deriveCounters(normalized),
    ...(normalized.counters && typeof normalized.counters === "object" ? normalized.counters : {}),
  };
  return normalized;
}

async function replaceIndexedRecords(client, state) {
  await client.query("delete from eazinvoice_records");
  for (const collection of STATE_COLLECTIONS) {
    const records = toArray(state[collection]);
    for (let index = 0; index < records.length; index += 1) {
      const record = records[index];
      await client.query(
        `insert into eazinvoice_records
          (id, record_type, owner_user_id, company_id, business_id, status, record, updated_at)
         values ($1, $2, $3, $4, $5, $6, $7::jsonb, now())`,
        [
          idForRecord(collection, record, index),
          collection,
          ownerUserIdForRecord(collection, record),
          companyIdForRecord(record),
          businessIdForRecord(record),
          statusForRecord(record),
          JSON.stringify(record),
        ],
      );
    }
  }
}

async function pruneNormalizedFinancialTables(client) {
  const tables = [
    "eazinvoice_bank_reconciliation_matches",
    "eazinvoice_bank_statement_lines",
    "eazinvoice_bank_statement_import_batches",
    "eazinvoice_bank_accounts",
    "eazinvoice_transaction_compliance_snapshots",
    "eazinvoice_compliance_obligations",
    "eazinvoice_tds_transactions",
    "eazinvoice_payment_reversals",
    "eazinvoice_vendor_payment_reversals",
    "eazinvoice_customer_refunds",
    "eazinvoice_vendor_refunds",
    "eazinvoice_credit_notes",
    "eazinvoice_vendor_credits",
    "eazinvoice_journal_lines",
    "eazinvoice_journal_entries",
    "eazinvoice_financial_events",
    "eazinvoice_vendor_bills",
    "eazinvoice_payments",
    "eazinvoice_invoice_items",
    "eazinvoice_purchase_order_items",
    "eazinvoice_invoices",
    "eazinvoice_purchase_orders",
    "eazinvoice_customers",
    "eazinvoice_vendors",
  ];
  for (const table of tables) {
    await client.query(`delete from ${table}`);
  }
}

export async function saveStateToPostgresWithinTransaction(client, state, options = {}) {
  const normalized = normalizeStateDocument(state);
  const metadata = {
    source: options.source || "unknown",
    sourcePath: options.sourcePath || "",
    counts: Object.fromEntries(STATE_COLLECTIONS.map((collection) => [collection, normalized[collection].length])),
  };

  if (options.expectedVersion !== undefined) {
        const current = await client.query(
          "select version from eazinvoice_state_documents where state_key = $1 for update",
          [STATE_KEY],
        );
        const currentVersion = current.rows[0]?.version;
        if (currentVersion === undefined || Number(currentVersion) !== Number(options.expectedVersion)) {
          throw new Error("Postgres authoritative state changed before this write could commit.");
        }
  } else {
        await client.query(
          "select version from eazinvoice_state_documents where state_key = $1 for update",
          [STATE_KEY],
        );
  }
  await client.query(
        `insert into eazinvoice_state_documents (state_key, state, source, source_path, updated_at)
         values ($1, $2::jsonb, $3, $4, now())
         on conflict (state_key) do update set
          state = excluded.state,
          source = excluded.source,
          source_path = excluded.source_path,
          version = eazinvoice_state_documents.version + 1,
          updated_at = now()`,
         [STATE_KEY, JSON.stringify(normalized), metadata.source, metadata.sourcePath],
      );
  await replaceIndexedRecords(client, normalized);
  if (options.testFailurePoint === "after_state_document" && process.env.NODE_ENV !== "production") {
        throw new Error("Injected Postgres state persistence failure after state document.");
      }
  if (options.syncNormalized !== false) {
        await pruneNormalizedFinancialTables(client);
        await syncCoreTables(client, normalized, {
          audit: false,
          pruneChildRows: true,
          source: options.source || "runtime-postgres",
        });
        await syncFinancialTables(client, normalized);
        const divergences = await detectFinancialStateDivergence(client, normalized);
        if (divergences.length) {
          await client.query(
            `insert into eazinvoice_financial_divergence_checks (business_id, domain, record_id, severity, expected, actual)
             values ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
            [
              divergences[0].businessId || null,
              divergences[0].domain,
              divergences[0].recordId || null,
              divergences[0].severity || "critical",
              JSON.stringify(divergences[0].expected || {}),
              JSON.stringify(divergences[0].actual || {}),
            ],
          );
          throw new Error(`Postgres financial divergence detected in ${divergences[0].domain}.`);
        }
  }
  await client.query(
        `insert into eazinvoice_audit_events (event_type, entity_type, metadata)
         values ($1, $2, $3::jsonb)`,
        ["postgres_state_saved", "system", JSON.stringify(metadata)],
      );
  const version = await client.query(
        "select version from eazinvoice_state_documents where state_key = $1",
        [STATE_KEY],
      );
  return { ...metadata, version: Number(version.rows[0]?.version || 1) };
}

export async function saveStateToPostgres(state, options = {}) {
  return withPostgresTransaction(
    async (client) => {
      await client.query(
        "select pg_advisory_xact_lock(hashtext($1))",
        [String(options.advisoryLockKey || `eazinvoice:auth-state:${STATE_KEY}`)],
      );
      return saveStateToPostgresWithinTransaction(client, state, options);
    },
    { environment: process.env.NODE_ENV, operation: options.operation, pool: options.pool, writeCeilingGuard: options.writeCeilingGuard, writeCeilingGuardFactory: options.writeCeilingGuardFactory },
  );
}

export async function loadStateWithClient(client, { lock = false } = {}) {
  async function hydrateLedgerAccounts(state) {
    const ledgerRows = await client.query(
      `select id,
              owner_user_id as "ownerUserId",
              company_id as "companyId",
              business_id as "businessId",
              account_code as "accountCode",
              account_name as "accountName",
              account_type as "accountType",
              normal_balance as "normalBalance",
              system_account as "systemAccount",
              status,
              account_role as "accountRole",
              balance_sheet_category as "balanceSheetCategory",
              record,
              created_at as "createdAt",
              updated_at as "updatedAt"
       from eazinvoice_ledger_accounts
       where status <> 'deleted'
       order by account_code, id`,
    );
    state.ledgerAccounts = ledgerRows.rows.map((row) => ({
      ...row,
      ...(row.record && typeof row.record === "object" ? row.record : {}),
      id: row.id,
      ownerUserId: row.ownerUserId,
      companyId: row.companyId,
      businessId: row.businessId,
      accountCode: row.accountCode,
      accountName: row.accountName,
      accountType: row.accountType,
      normalBalance: row.normalBalance,
      systemAccount: Boolean(row.systemAccount),
      status: row.status || "active",
      accountRole: row.accountRole,
      balanceSheetCategory: row.balanceSheetCategory,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
    return state;
  }

    const document = await client.query(
      `select state, version from eazinvoice_state_documents where state_key = $1${lock ? " for update" : ""}`,
      [STATE_KEY],
    );
    if (document.rows[0]?.state) {
      const state = normalizeStateDocument(document.rows[0].state);
      return {
        state: await hydrateLedgerAccounts(state),
        version: Number(document.rows[0].version || 1),
      };
    }

    const records = await client.query(
      "select record_type, record from eazinvoice_records order by record_type, id",
    );
    const state = {};
    STATE_COLLECTIONS.forEach((collection) => {
      state[collection] = [];
    });
    records.rows.forEach((row) => {
      if (!STATE_COLLECTIONS.includes(row.record_type)) return;
      state[row.record_type].push(row.record);
    });
    state.counters = deriveCounters(state);
    return { state: await hydrateLedgerAccounts(normalizeStateDocument(state)), version: null };
}

export async function loadAuthoritativeStateFromPostgres(options = {}) {
  return withPostgresTransaction(async (client) => {
    const document = await client.query(
      "select state, version from eazinvoice_state_documents where state_key = $1",
      [STATE_KEY],
    );
    return {
      state: normalizeStateDocument(document.rows[0]?.state || {}),
      version: document.rows[0]?.version == null ? null : Number(document.rows[0].version),
    };
  }, { pool: options.pool });
}

export async function loadStateFromPostgres() {
  const loaded = await loadAuthoritativeStateFromPostgres();
  return loaded.state;
}

export async function withAuthoritativeStateMutation(mutation, options = {}) {
  return withPostgresTransaction(async (client) => {
    await client.query(
      "select pg_advisory_xact_lock(hashtext($1))",
      [String(options.advisoryLockKey || `eazinvoice:auth-state:${STATE_KEY}`)],
    );
    const loaded = await loadStateWithClient(client, { lock: true });
    const outcome = await mutation(loaded.state, { version: loaded.version, client });
    if (outcome?.persist === false) {
      return { ...outcome, version: loaded.version };
    }
    const nextState = outcome?.state || loaded.state;
    const metadata = await saveStateToPostgresWithinTransaction(client, nextState, {
      source: options.source || "runtime-postgres-authoritative-mutation",
      sourcePath: "postgres",
      ...(loaded.version === null ? {} : { expectedVersion: loaded.version }),
      operation: options.operation,
    });
    return { ...outcome, state: nextState, version: metadata.version };
  }, { environment: process.env.NODE_ENV, operation: options.operation, pool: options.pool, writeCeilingGuard: options.writeCeilingGuard, writeCeilingGuardFactory: options.writeCeilingGuardFactory });
}

export async function describePostgresState() {
  return withPostgresTransaction(async (client) => {
    const document = await client.query(
      `select state_key, source, source_path, version, updated_at
       from eazinvoice_state_documents
       where state_key = $1`,
      [STATE_KEY],
    );
    const counts = await client.query(
      "select record_type, count(*)::int as count from eazinvoice_records group by record_type order by record_type",
    );
    return {
      hasStateDocument: Boolean(document.rows[0]),
      stateDocument: document.rows[0] || null,
      recordCounts: counts.rows,
    };
  }, {});
}
