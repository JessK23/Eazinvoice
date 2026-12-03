import assert from 'node:assert/strict';
import test from 'node:test';
import { syntheticCompleteFixture, validateSyntheticFixture } from '../scripts/option-b-batch-a1-object-validator.mjs';

const defects = [
  ['missing invoice/customer FK', f => f.financialFks = f.financialFks.filter(x => x !== 'invoice_customer'), 'A1-FINANCIAL-FK-COUNT'],
  ['missing allocation/payment FK', f => f.financialFks = f.financialFks.filter(x => x !== 'allocation_payment'), 'A1-FINANCIAL-FK-COUNT'],
  ['missing allocation/invoice FK', f => f.financialFks = f.financialFks.filter(x => x !== 'allocation_invoice'), 'A1-FINANCIAL-FK-COUNT'],
  ['missing invoice-item/invoice FK', f => f.financialFks = f.financialFks.filter(x => x !== 'invoice_item_invoice'), 'A1-FINANCIAL-FK-COUNT'],
  ['missing purchase-order/vendor FK', f => f.financialFks = f.financialFks.filter(x => x !== 'purchase_order_vendor'), 'A1-FINANCIAL-FK-COUNT'],
  ['missing purchase-order-item/parent FK', f => f.financialFks = f.financialFks.filter(x => x !== 'purchase_item_order'), 'A1-FINANCIAL-FK-COUNT'],
  ['invalid company-only financial FK', f => f.resources.eazinvoice_payments.canonicalCompanyFk = false, 'A1-CANONICAL-FK-MISSING:eazinvoice_payments'],
  ['incorrect id versus line_id identity', f => f.resources.eazinvoice_invoice_items.primaryKey = ['id'], 'A1-PK-MISMATCH:eazinvoice_invoice_items'],
  ['incorrect canonical company identity', f => f.resources.eazinvoice_customers.canonicalCompanyFk = false, 'A1-CANONICAL-FK-MISSING:eazinvoice_customers'],
  ['duplicate authoritative constraint', f => f.uniqueTargets.push('invoices'), 'A1-COMPOSITE-UNIQUE-TARGET-MISSING'],
  ['incorrect immutability function columns', f => f.resources.eazinvoice_invoices.ownershipTypes = ['text'], 'A1-OWNERSHIP-TYPE-CHECKS-MISSING:eazinvoice_invoices'],
  ['missing immutability trigger attachment', f => f.resources.eazinvoice_vendors.immutableTrigger = false, 'A1-IMMUTABILITY-TRIGGER-MISSING:eazinvoice_vendors'],
  ['missing company-specific uniqueness replacement', f => f.companyUnique.pop(), 'A1-COMPANY-UNIQUE-MISSING'],
  ['missing required historical audit', f => f.audits = f.audits.filter(x => x !== 'invoice_customer'), 'A1-AUDIT-CHECK-MISSING:invoice_customer'],
  ['missing validation statement', f => f.validationStatements = 15, 'A1-VALIDATION-COUNT'],
  ['missing final mandatory ownership enforcement', f => f.mandatoryOwnership = 15, 'A1-MANDATORY-OWNERSHIP-COUNT'],
  ['missing line-item company/business consistency', f => f.resources.eazinvoice_invoice_items.parentBusinessConsistency = false, 'A1-PARENT-CONSISTENCY-MISSING:eazinvoice_invoice_items'],
  ['composite ownership null bypass', f => f.resources.eazinvoice_payments.ownershipTypes = ['text'], 'A1-OWNERSHIP-TYPE-CHECKS-MISSING:eazinvoice_payments'],
  ['incorrect referenced target uniqueness', f => f.uniqueTargets.pop(), 'A1-COMPOSITE-UNIQUE-TARGET-MISSING'],
  ['incorrect replacement-before-removal sequencing', f => f.historicalReplacement.beforeRemoval = false, 'A1-REPLACEMENT-ORDER-INVALID'],
  ['missing application compatibility prerequisite', f => f.applicationCompatibility = false, 'A1-APPLICATION-COMPATIBILITY-MISSING'],
  ['superseded combined candidate activated', f => f.supersededExcluded = false, 'A1-SUPERSEDED-CANDIDATE-ACTIVATED'],
  ['descriptor hash mismatch', f => f.descriptorHashes = 7, 'A1-DESCRIPTOR-HASH-MISSING'],
  ['constraint name appears only in comment', f => f.resources.eazinvoice_invoices.canonicalCompanyFk = false, 'A1-CANONICAL-FK-MISSING:eazinvoice_invoices'],
  ['constraint attached to wrong child table', f => f.resources.eazinvoice_invoices.parentBusinessConsistency = false, 'A1-PARENT-CONSISTENCY-MISSING:eazinvoice_invoices'],
  ['name and definition in different statements', f => f.resources.eazinvoice_customers.canonicalCompanyFk = false, 'A1-CANONICAL-FK-MISSING:eazinvoice_customers'],
  ['missing ownership type compatibility checks', f => f.resources.eazinvoice_customers.ownershipTypes = ['text'], 'A1-OWNERSHIP-TYPE-CHECKS-MISSING:eazinvoice_customers'],
  ['ineffective dependent_count guard', f => f.historicalReplacement.dependencyGuard = false, 'A1-DEPENDENCY-GUARD-INEFFECTIVE'],
  ['replacement index lacks exact catalog attributes', f => f.historicalReplacement.exactCatalog = false, 'A1-INDEX-CATALOG-GUARD-INCOMPLETE'],
  ['historical uniqueness documented but not implemented', f => f.historicalReplacement.implemented = false, 'A1-UNIQUENESS-REPLACEMENT-MISSING']
];

test('complete independent synthetic fixture passes', () => assert.equal(validateSyntheticFixture(syntheticCompleteFixture()).ok, true));
for (const [name, mutate, expected] of defects) test(`rejects ${name}`, () => { const f = syntheticCompleteFixture(); mutate(f); const r = validateSyntheticFixture(f); assert.equal(r.ok, false); assert.ok(r.errors.includes(expected), `${name}: ${r.errors.join(',')}`); });
