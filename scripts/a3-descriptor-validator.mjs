import fs from 'node:fs';
import crypto from 'node:crypto';

const hash = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase();
const requiredEdges = [['a3-01-resource-ownership','a3-historical-resource-preflight'],['a3-02-composite-unique','a3-01-resource-ownership'],['a3-02-composite-unique','a3-resource-column-catalog'],['a3-02-composite-unique','a3-pre-uniqueness-audit'],['a3-03-relationships','a3-02-composite-unique'],['a3-03-relationships','a3-unique-target-catalog'],['a3-04-audit','a3-03-relationships'],['a3-05-dependencies','a3-04-audit'],['a3-06-validation','a3-05-dependencies'],['a3-07-ownership','a3-06-validation'],['a3-08-immutability','a3-07-ownership']];
export function validateA3Descriptor(d,{root=process.cwd(),integrated=false}={}) {
  if(d.status!=='design-only'||d.execution!=='disabled') throw new Error('A3 descriptor must remain design-only and disabled');
  const ids=new Set(), external=new Set(d.externalDependencies||[]), gates=new Set();
  for(const g of d.supplementalGates||[]){if(gates.has(g.id)||external.has(g.id))throw new Error(`supplemental gate is not an internal graph node: ${g.id}`);gates.add(g.id);const p=`${root}/database/design/${g.artifact}`;if(!fs.existsSync(p)||hash(p)!==g.sha256)throw new Error(`supplemental gate hash: ${g.id}`);}
  const units=d.units||[], graph=new Set([...gates,...units.map(u=>u.id)]), edges=[];
  for(const g of d.supplementalGates||[]) for(const dep of g.dependsOn||[]){edges.push([g.id,dep]);if(!graph.has(dep)&&!external.has(dep))throw new Error(`A3 gate dependency must be declared: ${dep}`);}
  for(const u of units){if(ids.has(u.id))throw new Error('duplicate A3 unit');ids.add(u.id);if(!/^option-b-corrected-track\/implementation\/group-a3-/.test(u.artifact)||!/^[A-F0-9]{64}$/i.test(u.sha256))throw new Error(`invalid A3 artifact: ${u.id}`);const p=`${root}/database/design/${u.artifact}`;if(!fs.existsSync(p)||hash(p)!==u.sha256)throw new Error(`A3 artifact hash: ${u.id}`);for(const dep of u.dependsOn||[]){edges.push([u.id,dep]);if(!graph.has(dep)&&!external.has(dep))throw new Error(`A3 dependency must be declared: ${dep}`);}}
  for(const g of ['a3-historical-resource-preflight','a3-resource-column-catalog','a3-pre-uniqueness-audit','a3-unique-target-catalog'])if(!gates.has(g))throw new Error('missing mandatory A3 gate artifact');
  if(external.size)throw new Error('A3 internal gates cannot be external dependencies');
  const exact=['a3-01-resource-ownership','a3-02-composite-unique','a3-03-relationships','a3-04-audit','a3-05-dependencies','a3-06-validation','a3-07-ownership','a3-08-immutability'];if(JSON.stringify([...ids])!==JSON.stringify(exact))throw new Error('exact A3 unit identity/order mismatch');
  for(const [from,to] of requiredEdges)if(!edges.some(e=>e[0]===from&&e[1]===to))throw new Error(`missing mandatory A3 edge: ${from} -> ${to}`);
  const visiting=new Set(),visited=new Set();const walk=n=>{if(visiting.has(n))throw new Error(`A3 dependency cycle: ${n}`);if(visited.has(n))return;visiting.add(n);for(const [from,to] of edges)if(from===n)walk(to);visiting.delete(n);visited.add(n);};for(const n of [...ids,...gates])walk(n);
  if(integrated)throw new Error('A3 cannot bypass unresolved Batch A2 closure register');return true;
}
