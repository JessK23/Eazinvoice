import fs from 'node:fs';import crypto from 'node:crypto';

export const VALID_CLASSES = new Set(['offline-implementation-defect','offline-implemented-unverified','live-verification-required','historical-transition-required','operational-activation-required']);
export const REQUIRED_A2_IDS = Object.freeze(['A2-R3-4-R4-LEGACY-OID-SEPARATION','A2-R3-4-R4-EXACT-CATALOG-DEFINITIONS','A2-R3-4-R4-DEPENDENCY-ALLOWLIST','A2-R3-4-PRE-UNIQUENESS-COVERAGE','A2-R3-3-HISTORICAL-LINEAGE','A2-R3-2R-STAGE-B-D-CATALOG','A2-R3-2R-BEHAVIORAL-ACCEPTANCE','A2-OPERATIONAL-ACTIVATION']);
const REQUIRED_A2_DEFINITION_HASHES=Object.freeze({
 'A2-R3-4-R4-LEGACY-OID-SEPARATION':'E1405D09ADAB81FC43519F0DFC476058A5FE179F99884C751F408DE983A25CC1','A2-R3-4-R4-EXACT-CATALOG-DEFINITIONS':'3366AC49E4D8EFEC645E608E25AB23C180FDE4591A127B2D5C35ED703F3CC5A0','A2-R3-4-R4-DEPENDENCY-ALLOWLIST':'E564EDEA6D42FD8A8362AAE1D9A81B1006D7C44F6F44F5CC8AF27128950D339E','A2-R3-4-PRE-UNIQUENESS-COVERAGE':'48F1AFD22A46D817AA702E1F05874F8F97BCA07CB336683368DC3A89343E38BB','A2-R3-3-HISTORICAL-LINEAGE':'68B8BD7E97C24D953A8A57EC70CBDD9796524EE1FBCE962ED7143DC029F74901','A2-R3-2R-STAGE-B-D-CATALOG':'2C95D672A5DC9D3AE7E9C856B4B76F07287F98B0D54F825152CD870C8AF59516','A2-R3-2R-BEHAVIORAL-ACCEPTANCE':'A8EB8F5D85A786AC7AADF850E26B2E8DD6CCFFF6A7F62282EE5D24B9AF2B4925','A2-OPERATIONAL-ACTIVATION':'BA934F1DFEF87DCA6B73408D80AA6E746C36D579EFF22A7C114A472003ECCB5F'
});
export function validateA2ClosureRegister(register,{integrated=false,operational=false}={}){
  if(!register||register.batch!=='A2'||register.status!=='PARTIAL'||!Array.isArray(register.entries)||register.entries.length===0) throw new Error('invalid or missing Batch A2 closure register');
  const ids=new Set();
  for(const e of register.entries){
    if(!e.id||ids.has(e.id)) throw new Error('duplicate or missing closure requirement identifier');
    ids.add(e.id);
    if(!VALID_CLASSES.has(e.classification)||e.status!=='open'||e.blocking!==true) throw new Error(`unsupported closure claim: ${e.id}`);
    if(!e.source||!e.defect||!e.requiredResolution||!e.requiredAcceptanceEvidence||!Array.isArray(e.acceptanceEvidence)||e.acceptanceEvidence.length!==0) throw new Error(`unverifiable closure evidence: ${e.id}`);
    const material={id:e.id,origin:e.origin,source:e.source,defect:e.defect,requiredResolution:e.requiredResolution,requiredAcceptanceEvidence:e.requiredAcceptanceEvidence,classification:e.classification,blocking:e.blocking};
    if(crypto.createHash('sha256').update(JSON.stringify(material)).digest('hex').toUpperCase()!==REQUIRED_A2_DEFINITION_HASHES[e.id]) throw new Error(`mandatory closure definition drift: ${e.id}`);
  }
  if(ids.size!==REQUIRED_A2_IDS.length||REQUIRED_A2_IDS.some(id=>!ids.has(id))) throw new Error('incomplete mandatory Batch A2 requirement inventory');
  if(integrated||operational||register.integratedAcceptance!=='blocked') throw new Error('Batch A2 closure register blocks integrated or operational acceptance');
  return true;
}
export function validateA2ClosureRegisterFile(path,options){return validateA2ClosureRegister(JSON.parse(fs.readFileSync(path,'utf8')),options);}
