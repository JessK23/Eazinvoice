import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createApi } from "../apps/api/src/index.js";

const indexSource = readFileSync(new URL("../apps/api/src/index.js", import.meta.url), "utf8");
const serverSource = readFileSync(new URL("../apps/api/src/server.js", import.meta.url), "utf8");
const postgresAccountingSource = readFileSync(new URL("../apps/api/src/postgres-accounting.js", import.meta.url), "utf8");

test("PostgreSQL ledger-account reads forward the authorized business as company scope", () => {
  assert.match(indexSource, /const workspace = this\.resolveAccountingWorkspace\(user, options, "read"\);\s+return getLedgerAccounts\(workspace\.owner, \{ \.\.\.workspace\.options, actorUserId: user\.id, identityRepository \}/);
});

test("accounting-account GET preserves the validated workspace request boundary", () => {
  assert.match(serverSource, /url\.pathname === "\/accounting\/accounts" && req\.method === "GET"/);
  assert.match(serverSource, /workspaceOwnerUserId: url\.searchParams\.get\("workspaceOwnerUserId"\) \|\| null/);
  assert.match(serverSource, /businessId: url\.searchParams\.get\("businessId"\) \|\| null/);
});

test("accounting workspace resolution fails closed for unknown businesses", () => {
  assert.match(indexSource, /const business = options\.businessId \? store\.getBusinessById\(options\.businessId\) : null;\s+if \(options\.businessId && !business\) \{\s+throw new Error\("Business workspace access denied"\);/);
  assert.match(indexSource, /resolveAccountingWorkspace\(user, options = \{\}, permission = "read"\)/);
  assert.match(indexSource, /if \(!workspace\.businessId \|\| \(requestedBusinessId && workspace\.businessId !== requestedBusinessId\)\)/);
});

test("accounting writes validate the requested business before delegation", () => {
  assert.match(serverSource, /url\.pathname === "\/accounting\/accounts" && req\.method === "POST"[\s\S]*?businessId: body\.businessId \|\| body\.companyId \|\| null/);
  assert.match(serverSource, /url\.pathname === "\/accounting\/journals" && req\.method === "POST"[\s\S]*?businessId: body\.businessId \|\| body\.companyId \|\| null/);
});

test("accounting workspace authorization rejects unknown businesses before initialization", () => {
  const store = {
    getBusinessById(id) {
      return id === "biz_0018" ? { id, ownerUserId: "usr_0018" } : null;
    },
  };
  const api = createApi({ store });
  const owner = { id: "usr_0018", role: "user" };

  assert.throws(
    () => api.resolveAccountingWorkspace(owner, { businessId: "biz_9999" }, "read"),
    /Business workspace access denied/,
  );
  assert.deepEqual(
    api.resolveAccountingWorkspace(owner, { businessId: "biz_0018" }, "read").businessId,
    "biz_0018",
  );
});

test("PostgreSQL ledger-account reads retain business context on the query connection", () => {
  assert.match(postgresAccountingSource, /export async function getLedgerAccounts\(user, options = \{\}\)[\s\S]*?return accountingTransaction\(/);
  assert.match(postgresAccountingSource, /accounts: \(await listAccounts\(client, ownerUserId, businessId\)\)\.map\(publicAccount\),[\s\S]*?businessId, actorUserId: ownerUserId/);
});

test("ledger writes populate the RLS-authoritative business scope", () => {
  assert.match(postgresAccountingSource, /insert into eazinvoice_ledger_accounts[\s\S]*?company_id, business_id/);
  assert.match(postgresAccountingSource, /insert into eazinvoice_ledger_transactions[\s\S]*?company_id, business_id/);
  assert.match(postgresAccountingSource, /insert into eazinvoice_ledger_entries[\s\S]*?company_id, business_id/);
  assert.match(postgresAccountingSource, /insert into eazinvoice_journal_entries[\s\S]*?company_id, business_id/);
  assert.match(postgresAccountingSource, /insert into eazinvoice_journal_lines[\s\S]*?company_id, business_id/);
  assert.match(postgresAccountingSource, /insert into eazinvoice_financial_events[\s\S]*?journal_posted[\s\S]*?on conflict \(business_id, idempotency_key\)/);
  assert.match(postgresAccountingSource, /update eazinvoice_journal_entries set financial_event_id/);
});

test("ledger reads use business scope rather than company scope", () => {
  assert.match(postgresAccountingSource, /business_id = \$\$\{params\.length\}/);
  assert.match(postgresAccountingSource, /where e\.owner_user_id = \$1 and e\.account_id = \$2 and \(\$3::text is null or e\.business_id = \$3\)/);
  assert.doesNotMatch(postgresAccountingSource, /where owner_user_id = \$1 and \(\$2::text is null or company_id = \$2\)/);
});

test("financial ledger operations carry PostgreSQL business context", () => {
  assert.match(postgresAccountingSource, /export async function createLedgerAccount[\s\S]*?return accountingTransaction\(/);
  assert.match(postgresAccountingSource, /export async function createJournalEntry[\s\S]*?return accountingTransaction\(/);
  assert.match(postgresAccountingSource, /export async function getBookEntries[\s\S]*?return accountingTransaction\(/);
  assert.match(postgresAccountingSource, /function accountingTransaction\([\s\S]*?companyDataPlane[\s\S]*?businessId/);
  assert.match(postgresAccountingSource, /function requiredBusinessId\(options = \{\}\)[\s\S]*?Authorized business context is required/);
});

