// Offline infrastructure prototype. No production transport or executable entry point.
import {createHash, verify, createPublicKey} from 'node:crypto';
import {openSync,writeFileSync,fsyncSync,closeSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const requireThat=(v,m)=>{if(!v)throw Error(m)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const canonical=v=>{if(v===null||['string','boolean'].includes(typeof v)||Number.isSafeInteger(v))return v;if(Array.isArray(v))return v.map(canonical);requireThat(v&&Object.getPrototypeOf(v)===Object.prototype,'invalid JSON');return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));};
const bytes=v=>Buffer.from(JSON.stringify(canonical(v)));
export const queries=Object.freeze({identity:'SELECT current_database() AS database, current_user AS role, current_setting(\'server_version_num\') AS version',constraints:'SELECT oid, conname, connamespace, conrelid, confrelid, conkey, confkey, confupdtype, confdeltype, confmatchtype, condeferrable, condeferred, convalidated, conindid, conpfeqop, conppeqop, conffeqop FROM pg_catalog.pg_constraint WHERE contype = \'f\'',dependencies:'SELECT classid,objid,objsubid,refclassid,refobjid,refobjsubid,deptype FROM pg_catalog.pg_depend WHERE classid IN (\'pg_catalog.pg_constraint\'::regclass,\'pg_catalog.pg_trigger\'::regclass)'});
export function verifySyntheticAuthorization(envelope,policy,now){
 const a=envelope.payload; requireThat(a?.mode==='SYNTHETIC_ONLY'&&policy.mode==='SYNTHETIC_ONLY','runtime authorization unavailable');
 const key=createPublicKey(policy.publicKey); requireThat(key.asymmetricKeyType==='ed25519','key type');
 requireThat(sha(key.export({type:'spki',format:'der'}))===policy.keyFingerprint,'key fingerprint');
 requireThat(verify(null,bytes(a),key,Buffer.from(envelope.signature,'base64')),'signature');
 requireThat(/^[a-f0-9]{64}$/.test(a.nonce),'nonce');
 requireThat(Number.isSafeInteger(now)&&Number.isSafeInteger(a.start)&&Number.isSafeInteger(a.end)&&a.start<=now&&now<a.end&&a.end-a.start<=300000,'validity');
 requireThat(bytes(a.bindings).equals(bytes(policy.bindings)),'binding mismatch');
 requireThat(Array.isArray(a.operations)&&a.operations.length>0&&new Set(a.operations).size===a.operations.length&&a.operations.every(x=>Object.hasOwn(queries,x)&&policy.operations.includes(x)),'operation');
 return Object.freeze({nonce:a.nonce,operations:Object.freeze([...a.operations]),digest:sha(bytes(a))});
}
// Atomic exclusive claim; crash burns nonce. Requires a separately secured local directory in deployment.
export function claimSyntheticNonce(directory,authorization){requireThat(/^[a-f0-9]{64}$/.test(authorization.nonce),'nonce');const fd=openSync(join(directory,authorization.nonce),'wx',0o600);try{writeFileSync(fd,authorization.digest);fsyncSync(fd);}finally{closeSync(fd);} }
export function inspectBinary(path,expected){requireThat(/^[a-f0-9]{64}$/.test(expected),'digest');const actual=sha(readFileSync(path));requireThat(actual===expected,'binary mismatch');return actual;}
export function createSyntheticDispatcher({envelope,policy,now,directory,transport}){
 const auth=verifySyntheticAuthorization(envelope,policy,now);claimSyntheticNonce(directory,auth);
 let used=false;return async operation=>{requireThat(!used,'dispatcher consumed');used=true;requireThat(auth.operations.includes(operation)&&Object.hasOwn(queries,operation),'operation prohibited');const rows=await transport(queries[operation]);requireThat(Array.isArray(rows),'rows');return {classification:'SYNTHETIC ONLY',operation,rows,digest:sha(bytes(rows)),runtimeAccepted:false};};
}
export function acceptRuntimeEvidence(){throw Error('runtime provenance unavailable');}
export function executeRuntime(){throw Error('GC-04B not authorized; transport unavailable');}

const hex64=/^[a-f0-9]{64}$/;
export function validateEnvironmentPreflight(input, expected){
 requireThat(input&&expected,'environment required');
 for(const k of ['version','executablePath','executableSha256','dataDirectory','clusterId','database','host','port','role'])requireThat(input[k]!==undefined&&expected[k]!==undefined,`missing ${k}`);
 requireThat(input.version==='17.11'&&expected.version==='17.11','PostgreSQL 17.11 required');
 requireThat(input.executablePath===expected.executablePath&&hex64.test(input.executableSha256)&&input.executableSha256===expected.executableSha256,'executable mismatch');
 requireThat(input.dataDirectory===expected.dataDirectory&&input.clusterId===expected.clusterId&&input.database===expected.database&&input.host===expected.host&&input.port===expected.port&&input.role===expected.role,'environment identity mismatch');
 requireThat(input.host==='127.0.0.1'||input.host==='::1'||input.host==='localhost','loopback required');
 requireThat(Number.isInteger(input.port)&&input.port>0&&input.port<65536,'port');
 return Object.freeze({preconnectionValidated:true,postconnectionIdentity:'NOT_VERIFIED'});
}
export const collectorOperations=Object.freeze(Object.fromEntries(['identity','constraints','dependencies','triggers','indexes','nullability'].map(x=>[x,Object.freeze({id:x,sql:queries[x]||`COLLECTOR:${x}`,readOnly:true})])));
export function collectorCoverage(records){
 requireThat(Array.isArray(records),'coverage records');
 const ids=new Set(records.map(x=>x.declarationId)); requireThat(records.length===116&&ids.size===116,'declaration coverage');
 return Object.freeze({declared:116,unique:ids.size,complete:true,transport:'UNAVAILABLE'});
}
export function runReadOnlyTransaction(transport,{timeoutMs=5000,signal}={}){
 requireThat(typeof transport==='function','transport');
 let rolledBack=false, released=false;
 const timeout=new Promise((_,reject)=>setTimeout(()=>reject(Object.assign(Error('statement timeout'),{sqlState:'57014'})),timeoutMs));
 const work=(async()=>{try{return await transport({readOnly:true,isolation:'repeatable read',statementTimeoutMs:timeoutMs,signal})}catch(e){rolledBack=true;throw e}finally{released=true}})();
 return Promise.race([work,timeout]).then(v=>({v,rolledBack,released}),(e)=>{if(!rolledBack)rolledBack=true;return Promise.reject(Object.assign(e,{rolledBack,released}))});
}
export function validateEvidenceRecord(record,context){
 requireThat(record&&context,'evidence');
 for(const k of ['authorizationId','runId','stageId','operationId','environmentId','databaseId','declarationId','expected','actual','transactionOutcome','artifactSha256','qualification'])requireThat(Object.hasOwn(record,k),`missing ${k}`);
 requireThat(record.runId===context.runId&&record.authorizationId===context.authorizationId&&record.environmentId===context.environmentId,'evidence binding');
 requireThat(hex64.test(record.artifactSha256),'artifact checksum');
 requireThat(record.qualification!=='runtime-PASS'&&record.provenance!=='trusted-runtime','runtime provenance unavailable');
 return Object.freeze({accepted:true,classification:record.qualification});
}
