import fs from 'node:fs';

export function validateExpandedUnit05Contract(contract, sql) {
  if (contract?.status !== 'candidate-only' || contract.execution !== 'disabled') throw new Error('Unit05 contract is not execution-locked');
  if (!Array.isArray(contract.presentRelationships) || contract.presentRelationships.length !== 8) throw new Error('Unit05 contract must declare exactly eight present relationships');
  if (!Array.isArray(contract.absentRelationships) || contract.absentRelationships.length !== 4) throw new Error('Unit05 contract must declare exactly four absent relationships');
  const names = contract.presentRelationships.map(r => r.constraint);
  if (new Set(names).size !== names.length || contract.absentRelationships.some(n => names.includes(n))) throw new Error('Unit05 contract relationship identities are duplicated or conflicting');
  for (const r of contract.presentRelationships) {
    if (!r.childRelation || !r.parentRelation || !Array.isArray(r.childColumns) || !Array.isArray(r.parentColumns) || r.childColumns.length !== r.parentColumns.length) throw new Error(`Unit05 contract row is malformed: ${r.id}`);
    if (!['a','c','r','n','d'].includes(r.update) || !['a','c','r','n','d'].includes(r.delete)) throw new Error(`Unit05 contract action is invalid: ${r.id}`);
    if (!r.sources?.length) throw new Error(`Unit05 contract provenance is missing: ${r.id}`);
    if (!sql.includes(`'${r.constraint}'`)) throw new Error(`Unit05 SQL is missing contract relationship: ${r.constraint}`);
  }
  for (const n of contract.absentRelationships) if (!sql.includes(`'${n}'`)) throw new Error(`Unit05 SQL is missing absent contract: ${n}`);
  if (contract.expectedCatalogShape?.outgoingDependencyTuples !== 40 || contract.expectedCatalogShape?.incomingTriggerDependencyTuples !== 32) throw new Error('Unit05 aggregate catalog contract is incomplete');
  return true;
}

if (process.argv[1]?.endsWith('a3-unit05-expanded-contract-validator.mjs')) {
  const contract = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const sql = fs.readFileSync(process.argv[3], 'utf8');
  validateExpandedUnit05Contract(contract, sql);
  process.stdout.write('A3_UNIT05_EXPANDED_CONTRACT_VALID\n');
}
