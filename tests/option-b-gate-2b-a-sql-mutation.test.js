import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { parseSql, validateSqlBundle } from '../scripts/option-b-batch-a1-object-validator.mjs';

const root = process.cwd();
const dir = path.join(root, 'database/design/option-b-corrected-track/implementation');
const names = ['01-ownership-preparation','02-composite-unique-keys','03-ownership-financial-constraints','04-historical-integrity-audits','05-uniqueness-reconciliation','06-constraint-validation','07-mandatory-ownership','08-ownership-immutability'];
const repositoryBundle = () => Object.fromEntries(names.map((n, i) => [`unit${i + 1}`, { source: n, text: fs.readFileSync(path.join(dir, `group-a1-${n}-CANDIDATE-NOT-APPROVED.sql`), 'utf8') }]));
const positiveBundle = () => ({ ...Object.fromEntries(names.map((n, i) => { const p = path.join(root, 'tests/fixtures/batch-a1-positive', `unit${i + 1}.sql`); return [`unit${i + 1}`, { source: p, text: fs.readFileSync(p, 'utf8') }]; })), metadata: { applicationCompatibility: true, supersededExcluded: true, descriptorHashes: 8 } });

test('actual repository SQL bundle is rejected for confirmed outstanding deficiencies', () => { const r = validateSqlBundle(repositoryBundle()); assert.equal(r.ok, false); assert.ok(r.errors.some((e) => e.startsWith('A1-CANONICAL-AUDIT-MISSING')) || r.errors.includes('A1-RELATIONSHIP-TYPE-CHECKS-MISSING')); });
test('independent complete positive SQL corpus passes the same validator', () => { const r = validateSqlBundle(positiveBundle()); assert.equal(r.ok, true, r.errors.join('\n')); });
const mutations = [
  ['missing invoice/customer FK', b => { b.unit3.text = b.unit3.text.replace(/ALTER TABLE eazinvoice_invoices[\s\S]*?a1_invoice_customer_company_fk[\s\S]*?;/i, ''); }, 'A1-FK-CORRESPONDENCE:a1_invoice_customer_company_fk'],
  ['wrong child table', b => { b.unit3.text = b.unit3.text.replace('a1_invoice_customer_company_fk', 'a1_wrong_company_fk'); }, 'A1-FK-CORRESPONDENCE:a1_invoice_customer_company_fk'],
  ['comment-only FK', b => { b.unit3.text = b.unit3.text.replace('a1_invoice_customer_company_fk', '-- a1_invoice_customer_company_fk'); }, 'A1-FK-CORRESPONDENCE:a1_invoice_customer_company_fk'],
  ['missing ownership type checks', b => { b.unit1.text = b.unit1.text.replace(/DO \$\$[\s\S]*?format_type[\s\S]*?END \$\$;/i, ''); }, 'A1-OWNERSHIP-TYPE-CHECKS-MISSING'],
  ['missing audit coverage', b => { b.unit4.text = b.unit4.text.split('\n').slice(0, 10).join('\n'); }, 'A1-AUDIT-COVERAGE-INCOMPLETE'],
  ['missing uniqueness replacement', b => { b.unit5.text = b.unit5.text.replace(/DROP CONSTRAINT/g, 'DOCUMENT CONSTRAINT'); }, 'A1-UNIQUENESS-REPLACEMENT-MISSING'],
  ['ineffective dependency guard', b => { b.unit5.text = b.unit5.text.replace('dependent_count <> 0', 'dependent_count < 0'); }, 'A1-DEPENDENCY-GUARD-INEFFECTIVE'],
  ['missing exact index predicates', b => { b.unit5.text = b.unit5.text.replace(/indisvalid/g, 'indis_valid'); }, 'A1-INDEX-CATALOG-GUARD-INCOMPLETE'],
  ['missing validation', b => { b.unit6.text = b.unit6.text.replace(/VALIDATE CONSTRAINT/gi, ''); }, 'A1-VALIDATION-COUNT'],
  ['missing not-null enforcement', b => { b.unit7.text = b.unit7.text.replace(/SET NOT NULL/gi, ''); }, 'A1-MANDATORY-OWNERSHIP-COUNT'],
  ['missing trigger', b => { b.unit8.text = b.unit8.text.replace(/CREATE TRIGGER a1_customers[\s\S]*?;/i, ''); }, 'A1-IMMUTABILITY-OBJECTS']
];
mutations.push(
  ['missing allocation/payment FK', b => { b.unit3.text = b.unit3.text.replace(/a1_allocation_payment_company_fk/g, 'removed'); }, 'A1-FK-CORRESPONDENCE:a1_allocation_payment_company_fk'],
  ['missing allocation/invoice FK', b => { b.unit3.text = b.unit3.text.replace(/a1_allocation_invoice_company_fk/g, 'removed'); }, 'A1-FK-CORRESPONDENCE:a1_allocation_invoice_company_fk'],
  ['missing invoice-item FK', b => { b.unit3.text = b.unit3.text.replace(/a1_invoice_item_invoice_company_fk/g, 'removed'); }, 'A1-FK-CORRESPONDENCE:a1_invoice_item_invoice_company_fk'],
  ['missing purchase-order/vendor FK', b => { b.unit3.text = b.unit3.text.replace(/a1_purchase_order_vendor_company_fk/g, 'removed'); }, 'A1-FK-CORRESPONDENCE:a1_purchase_order_vendor_company_fk'],
  ['missing purchase-item FK', b => { b.unit3.text = b.unit3.text.replace(/a1_purchase_item_order_company_fk/g, 'removed'); }, 'A1-FK-CORRESPONDENCE:a1_purchase_item_order_company_fk'],
  ['company-only financial FK', b => { b.unit3.text = b.unit3.text.replace('FOREIGN KEY (company_id,payment_id)', 'FOREIGN KEY (company_id)'); }, 'A1-FK-CORRESPONDENCE:a1_allocation_payment_company_fk'],
  ['line_id replaced by id', b => { b.unit1.text = b.unit1.text.replace(/line_id/g, 'id'); }, 'A1-PK-MISMATCH:line_id'],
  ['canonical company audit missing', b => { b.unit4.text = b.unit4.text.replace(/invoice_items_invalid_canonical_company/g, 'removed'); }, 'A1-CANONICAL-AUDIT-MISSING:invoice_items_invalid_canonical_company'],
  ['payment orphan inner join', b => { b.unit4.text += "\nSELECT 'payment_invoice_orphan_or_cross_company' AS check_name FROM x JOIN y ON true;"; }, 'A1-ORPHAN-AUDIT-INNER-JOIN'],
  ['allocation reversal orphan inner join', b => { b.unit4.text += "\nSELECT 'allocation_reversal_orphan' AS check_name FROM x JOIN y ON true;"; }, 'A1-ORPHAN-AUDIT-INNER-JOIN'],
  ['invoice duplicate predicate mismatch', b => { b.unit4.text = b.unit4.text.replace(/invoice_number_duplicates[\s\S]*?<>\s*''/i, 'invoice_number_duplicates'); }, 'A1-DUPLICATE-PREDICATE-MISMATCH'],
  ['purchase duplicate predicate mismatch', b => { b.unit4.text = b.unit4.text.replace(/purchase_number_duplicates[\s\S]*?<>\s*''/i, 'purchase_number_duplicates'); }, 'A1-DUPLICATE-PREDICATE-MISMATCH'],
  ['missing dependency constraint OID', b => { b.unit5.text = b.unit5.text.replace(/conindid/g, 'removed'); }, 'A1-EXACT-DEPENDENCY-OBJECTS-MISSING'],
  ['missing dependency class identity', b => { b.unit5.text = b.unit5.text.replace(/classid|objid|deptype/g, 'removed'); }, 'A1-EXACT-DEPENDENCY-OBJECTS-MISSING'],
  ['missing referenced target uniqueness', b => { b.unit2.text = b.unit2.text.replace(/CREATE UNIQUE INDEX/, 'CREATE INDEX'); }, 'A1-COMPOSITE-UNIQUE-TARGET-MISSING'],
  ['missing application prerequisite', b => { b.metadata.applicationCompatibility = false; }, 'A1-APPLICATION-COMPATIBILITY-MISSING'],
  ['superseded candidate activation metadata', b => { b.metadata.supersededExcluded = false; }, 'A1-SUPERSEDED-CANDIDATE-ACTIVATED'],
  ['descriptor metadata mutation', b => { b.metadata.descriptorHashes = 7; }, 'A1-DESCRIPTOR-HASH-MISSING'],
  ['historical replacement documentation only', b => { b.unit5.text = b.unit5.text.replace(/DROP CONSTRAINT/g, 'DOCUMENT CONSTRAINT'); }, 'A1-UNIQUENESS-REPLACEMENT-MISSING']
);
for (const [name, mutate, error] of mutations) test(`SQL mutation rejects ${name}`, () => { const b = positiveBundle(); mutate(b); const r = validateSqlBundle(b); assert.ok(r.errors.includes(error), `${name}: ${r.errors.join(',')}`); });
