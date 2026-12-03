import fs from 'node:fs';
import crypto from 'node:crypto';

// Canonicalization removes comments and whitespace only outside quoted SQL
// literals. Literal bytes are retained, so a changed string cannot normalize
// into the approved statement.
export function canonicalStatements(text) {
  const out=[]; let buf=''; let quote=false; let lineComment=false; let blockComment=false; let ws=false;
  for(let i=0;i<text.length;i+=1){const ch=text[i], next=text[i+1];
    if(lineComment){if(ch==='\n') lineComment=false; continue;}
    if(blockComment){if(ch==='*'&&next==='/'){blockComment=false;i+=1;} continue;}
    if(!quote&&ch==='-'&&next==='-'){lineComment=true;i+=1;continue;}
    if(!quote&&ch==='/'&&next==='*'){blockComment=true;i+=1;continue;}
    if(ch==="'"){buf+=ch;if(quote&&next==="'"){buf+=next;i+=1;}else{quote=!quote;}ws=false;continue;}
    if(!quote&&ch===';'){const v=buf.replace(/\s+/g,' ').trim();if(v)out.push(v);buf='';ws=false;continue;}
    if(!quote&&/\s/.test(ch)){ws=true;continue;}
    if(ws){if(buf&&!/[,(]$/.test(buf)&&ch!==')'&&ch!==',')buf+=' ';ws=false;}
    buf+=ch;
  }
  const v=buf.replace(/\s+/g,' ').trim();if(v)out.push(v);return out;
}

export function makePreservationBaseline() {
  const frozenPath='database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql';
  const frozen=fs.readFileSync(frozenPath);const hash=crypto.createHash('sha256').update(frozen).digest('hex').toUpperCase();
  if(hash!=='CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F')throw new Error('frozen source hash mismatch');
  const source=canonicalStatements(frozen.toString());const stageA=source.filter(s=>/ADD COLUMN IF NOT EXISTS/.test(s));const stageC=source.filter(s=>/CREATE UNIQUE INDEX IF NOT EXISTS/.test(s));const stageE=source.filter(s=>/ADD CONSTRAINT/.test(s));
  if(stageA.length!==18||stageC.length!==7||stageE.length!==23)throw new Error('frozen statement inventory mismatch');return{statements:[...stageA,...stageC,...stageE],counts:{stageA:18,stageC:7,stageE:23}};
}

export function validatePreservation(baseline,candidate){const stages=[candidate.stageA,candidate.stageC,candidate.stageE].map(canonicalStatements);const actual=stages.flat();const count=(xs)=>new Map(xs.map(s=>[s,(xs.filter(x=>x===s).length)]));const expected=count(baseline.statements),observed=count(actual);if(actual.length!==baseline.statements.length)throw new Error('statement count mismatch');for(const [s,n] of expected)if(observed.get(s)!==n)throw new Error('statement definition mismatch');if(stages[0].filter(s=>/ADD COLUMN IF NOT EXISTS/.test(s)).length!==baseline.counts.stageA||stages[1].filter(s=>/CREATE UNIQUE INDEX IF NOT EXISTS/.test(s)).length!==baseline.counts.stageC||stages[2].filter(s=>/ADD CONSTRAINT/.test(s)).length!==baseline.counts.stageE)throw new Error('statement stage mismatch');return true;}

const TRUSTED_EXTERNAL=new Set(['verified-baseline-025','canonical-company-schema-candidate','candidate-resource-preparation-gate','historical-ownership-population','historical-ownership-audit','pre-uniqueness-historical-audit','batch-a1-offline-structural-accepted','writer-compatibility','checkpoint-2-mutator-review','postgresql-catalog-compilation','provider-namespace-approval','historical-payment-classification','direction-value-conversion','historical-customer-mapping','checkpoint-2-mutator-acceptance','postgresql-live-acceptance']);
const REQUIRED_EDGES=[['group-a2-02-unique-targets','pre-uniqueness-historical-audit'],['group-a2-r3-2r-stage-c-unique-targets','pre-uniqueness-historical-audit'],['group-a2-r3-2r-stage-e-dependent-financial-constraints','group-a2-r3-2r-catalog-verification'],['group-a2-03-financial-constraints','group-a2-09-candidate-only-preparation'],['group-a2-04-historical-audits','group-a2-03-financial-constraints'],['group-a2-05-dependency-reconciliation','group-a2-04-historical-audits'],['group-a2-06-constraint-validation','group-a2-05-dependency-reconciliation'],['group-a2-07-mandatory-ownership','group-a2-06-constraint-validation'],['group-a2-08-ownership-immutability','group-a2-07-mandatory-ownership']];
const artifactPath=(artifact)=>{if(fs.existsSync(artifact))return artifact;if(artifact.includes('/implementation/'))return `database/design/option-b-corrected-track/implementation/${artifact.split('/').at(-1)}`;if(artifact.includes('/generated/'))return `database/design/option-b-corrected-track/generated/${artifact.split('/').at(-1)}`;return artifact;};
function definition(u){return JSON.stringify({id:u.id,artifact:u.artifact||null,sha256:u.sha256||null,classification:u.classification||null,authoritative:u.authoritative!==false,execution:u.execution||null,dependsOn:[...(u.dependsOn||[])].sort(),transaction:u.transaction||null,gate:u.gate||null});}
export function validateDescriptor(descriptor,otherDescriptor){
  if(descriptor.execution!=='disabled'||descriptor.status!=='design-only')throw new Error('execution must remain disabled');
  const ids=new Set((descriptor.units||[]).map(u=>u.id));if(ids.size!==descriptor.units.length)throw new Error('duplicate unit id');
  for(const unit of descriptor.units){const governed=unit.id.startsWith('group-a2-');if(governed&&unit.authoritative!==false&&(!unit.artifact||!/^option-b-corrected-track\/(implementation|generated)\//.test(unit.artifact)||!/^[0-9A-F]{64}$/i.test(unit.sha256||'')))throw new Error(`malformed authoritative artifact: ${unit.id}`);if(unit.authoritative===false&&unit.classification!=='frozen-source-evidence-only')throw new Error('invalid frozen-source classification');if(governed&&unit.authoritative!==false){const p=artifactPath(unit.artifact);if(!fs.existsSync(p))throw new Error(`missing artifact: ${unit.id}`);const h=crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase();if(h!==unit.sha256)throw new Error(`artifact hash: ${unit.id}`);}for(const dep of unit.dependsOn||[])if(!ids.has(dep)&&!TRUSTED_EXTERNAL.has(dep))throw new Error(`undeclared dependency: ${dep}`);}
  for(const dep of descriptor.dependsOn||[])if(!ids.has(dep)&&!TRUSTED_EXTERNAL.has(dep))throw new Error(`undeclared top-level dependency: ${dep}`);
  const state=new Map();const visit=(id)=>{if(state.get(id)===1)throw new Error('dependency cycle');if(state.get(id)===2)return;state.set(id,1);const u=descriptor.units.find(x=>x.id===id);for(const d of u?.dependsOn||[])if(ids.has(d))visit(d);state.set(id,2);};for(const id of ids)visit(id);
  for(const [id,dep] of REQUIRED_EDGES){const u=descriptor.units.find(x=>x.id===id);if(!u?.dependsOn?.includes(dep))throw new Error(`missing mandatory dependency: ${id}->${dep}`);}
  const frozen=descriptor.units.find(u=>u.id.endsWith('financial-structural-prerequisites-frozen-source'));if(frozen?.authoritative!==false)throw new Error('frozen evidence activated');
  if(otherDescriptor){const controlled=u=>u.authoritative!==false&&u.id.startsWith('group-a2-r3-2r-');const left=new Map(descriptor.units.filter(controlled).map(u=>[u.id,definition(u)]));const right=new Map(otherDescriptor.units.filter(controlled).map(u=>[u.id,definition(u)]));if(left.size!==right.size||[...left].some(([id,d])=>right.get(id)!==d))throw new Error('inconsistent authoritative stage definitions');}
  return true;
}
