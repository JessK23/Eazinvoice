import fs from 'node:fs';

export function validateR4AContract(contract) {
  if (contract.status !== 'offline-contract' || contract.execution !== 'disabled') throw new Error('R4-A contract must remain offline and disabled');
  const resources = new Set((contract.resources || []).map(r => r.id));
  for (const id of ['ledger_accounts','ledger_transactions','ledger_entries','journal_entries','journal_lines','financial_events','financial_divergence_checks']) if (!resources.has(id)) throw new Error(`missing mandatory resource: ${id}`);
  const relationships = contract.relationships || [];
  for (const id of ['FK-LEDGER-ENTRY-TRANSACTION','FK-LEDGER-ENTRY-ACCOUNT','FK-JOURNAL-LINE-JOURNAL','FK-JOURNAL-LINE-ACCOUNT','FK-JOURNAL-EVENT']) if (!relationships.some(r => r.id === id)) throw new Error(`missing required relationship: ${id}`);
  for (const r of relationships) if (!r.id || !r.child || !r.parent || !r.stage || !r.validation) throw new Error('incomplete relationship contract');
  for (const r of relationships) if (!r.parent.includes('(') || !r.child.includes('(')) throw new Error(`relationship lacks ordered attributes: ${r.id}`);
  const targets = new Set((contract.uniqueTargets || []).map(t => t.id));
  for (const r of relationships) if (r.id.startsWith('FK-') && !targets.has('UQ-COMPANY-ID-TARGETS')) throw new Error(`missing compatible unique target: ${r.id}`);
  const edges = contract.dependencyGraph?.edges || [];
  const nodes = new Set(contract.dependencyGraph?.nodes || []);
  for (const [a,b] of edges) if (!nodes.has(a) || !nodes.has(b)) throw new Error('dependency edge references unknown node');
  const seen = new Set(), active = new Set();
  const walk = n => { if (active.has(n)) throw new Error(`dependency cycle: ${n}`); if (seen.has(n)) return; active.add(n); for (const [a,b] of edges) if (a === n) walk(b); active.delete(n); seen.add(n); };
  for (const n of nodes) walk(n);
  const order = ['historical-resource-preflight','ownership-preparation','post-preparation-resource-catalog','pre-uniqueness-audit','composite-unique-targets','unique-target-catalog','relationship-preparation','historical-integrity-audit','restrictive-reconciliation','constraint-validation','mandatory-ownership','ownership-immutability'];
  for (let i=1;i<order.length;i++) if (!edges.some(([a,b]) => a===order[i-1] && b===order[i])) throw new Error(`missing prerequisite ordering: ${order[i-1]} -> ${order[i]}`);
  for (const t of contract.uniqueTargets || []) if (!t.relation || !Array.isArray(t.columns) || t.predicate === undefined) throw new Error(`incomplete unique target: ${t.id}`);
  if (!(contract.financialSourceTypes || []).length) throw new Error('missing financial authority evidence');
  if (!(contract.acceptanceScenarios || []).length) throw new Error('missing acceptance scenario');
  if (!(contract.unresolvedDecisions || []).length) throw new Error('unresolved decisions must be explicit');
  if (!contract.financialSourceTypes.some(s => s.literal === 'invoice')) throw new Error('missing invoice source authority');
  if (!contract.financialSourceTypes.some(s => s.literal === 'payment')) throw new Error('missing payment source authority');
  const account = contract.uniqueTargets.find(t => t.id === 'UQ-ACCOUNT-CODE');
  if (!account || !String(account.predicate).includes('company')) throw new Error('company-scoped uniqueness expectation missing');
  return true;
}

if (process.argv[1] && process.argv[1].endsWith('a3-r4a-contract-validator.mjs')) {
  const path = process.argv[2] || 'database/design/option-b-corrected-track/batch-a3-r4a-financial-authority-contract.json';
  validateR4AContract(JSON.parse(fs.readFileSync(path, 'utf8')));
  console.log('R4-A contract valid: offline-only, internally consistent');
}
