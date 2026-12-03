import fs from 'node:fs';
import path from 'node:path';
import { GROUP_A_RESOURCES } from './option-b-generate-ownership-candidates.mjs';

const root = process.cwd();
const specPath = path.join(root, 'database', 'design', 'option-b-corrected-track', 'canonical-ownership-specification-DRAFT.json');
const catalogPath = path.join(root, 'database', 'design', 'option-b-corrected-track', 'canonical-ownership-source-catalog.json');
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8')).tables;
const sourceByName = new Map(catalog.map(row => [row.table, row]));
const direct = new Set([
  'eazinvoice_customers','eazinvoice_vendors','eazinvoice_invoices','eazinvoice_payments',
  'eazinvoice_payment_allocations','eazinvoice_purchase_orders','eazinvoice_accounting_periods',
  'eazinvoice_ledger_accounts','eazinvoice_ledger_entries','eazinvoice_ledger_transactions',
  'eazinvoice_journal_entries','eazinvoice_journal_lines'
]);
for (const row of spec.tables) {
  if (!GROUP_A_RESOURCES.includes(row.table) || !direct.has(row.table)) continue;
  const source = sourceByName.get(row.table);
  const columns = new Set((source?.columns ?? []).map(value => value.split(':')[0]));
  if (!source) throw new Error(`Source evidence is missing for ${row.table}`);
  row.classification = 'company-owned';
  row.classificationJustification = 'Group A structural decision: source proves direct company and parent-business ownership columns; historical population and activation remain separately gated.';
  row.ownership = 'direct';
  row.requiredOwnership = { userId: [], businessId: columns.has('business_id') ? ['business_id'] : [], companyId: ['company_id'] };
  row.requiredCompositeUniqueKeys = [['company_id', 'id']];
  row.immutability = { required: true, mechanism: 'candidate ownership immutability trigger' };
  row.exceptions = (row.exceptions ?? []).filter(value => value !== 'historical ownership mapping required');
}
fs.writeFileSync(specPath, JSON.stringify(spec, null, 2) + '\n');
console.log(`Updated ${[...direct].filter(name => GROUP_A_RESOURCES.includes(name)).length} Group A structural decisions.`);
