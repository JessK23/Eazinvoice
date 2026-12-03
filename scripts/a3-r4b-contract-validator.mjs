import fs from 'node:fs';

export function validateR4BContract(c) {
  if (c.status !== 'candidate-only' || c.execution !== 'disabled') throw new Error('R4-B must remain candidate-only and disabled');
  for (const id of ['ledger_accounts','ledger_transactions','ledger_entries','journal_entries','journal_lines','financial_events','financial_divergence_checks']) if (!c.resources?.some(r=>r.id===id)) throw new Error(`missing resource: ${id}`);
  if (!c.historicalEvidence?.some(e=>e.id==='H-013-EVENT-UQ' && e.predicate===undefined)) throw new Error('historical event uniqueness evidence missing');
  if (!c.relationships?.some(r=>r.id==='FK-EVENT-JOURNAL') || !c.relationships.some(r=>r.id==='FK-JOURNAL-EVENT')) throw new Error('reciprocal event/journal contract missing');
  for (const r of c.relationships) if (!Array.isArray(r.child)||!Array.isArray(r.parent)||!r.childRelation||!r.parentRelation) throw new Error(`incomplete relationship: ${r.id}`);
  for (const r of c.relationships) if (r.child.join(',')===r.parent.join(',') && r.id.includes('ENTRY')) throw new Error(`legacy/replacement identity not distinguished: ${r.id}`);
  const ids=new Set(c.dependencyGraph?.order||[]), edges=c.dependencyGraph?.edges||[];
  for(const [a,b] of edges) if(!ids.has(a)||!ids.has(b)) throw new Error('dependency references unknown node');
  for(let i=1;i<(c.dependencyGraph?.order||[]).length;i++){const a=c.dependencyGraph.order[i-1],b=c.dependencyGraph.order[i];if(!edges.some(e=>e[0]===a&&e[1]===b))throw new Error(`missing dependency edge: ${a} -> ${b}`);}
  const active=new Set(),seen=new Set();const walk=n=>{if(active.has(n))throw new Error(`dependency cycle: ${n}`);if(seen.has(n))return;active.add(n);for(const [a,b] of edges)if(a===n)walk(b);active.delete(n);seen.add(n);};for(const n of ids)walk(n);
  const expected=['invoice','payment','payment_allocation','payment_allocation_reversal','customer_payment_reversal','customer_refund','vendor_bill','vendor_payment','vendor_payment_reversal','vendor_refund','sales_credit_note','vendor_credit','expense','expense_reversal','provider_settlement'];
  for(const s of expected)if(!c.sourceTypes?.includes(s))throw new Error(`missing source type: ${s}`);
  if(!c.acceptanceScenarios?.includes('same account code across companies succeeds')||!c.acceptanceScenarios?.includes('duplicate account code within company rejects'))throw new Error('company uniqueness acceptance contract missing');
  if(!c.checkpoint2Blockers?.length)throw new Error('Checkpoint 2 blockers missing');
  return true;
}

if (process.argv[1]?.endsWith('a3-r4b-contract-validator.mjs')) { const p=process.argv[2]||'database/design/option-b-corrected-track/batch-a3-r4b-financial-authority-contract.json'; validateR4BContract(JSON.parse(fs.readFileSync(p,'utf8'))); console.log('R4-B contract valid: candidate-only and execution-disabled'); }
