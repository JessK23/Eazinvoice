import fs from 'node:fs';
import path from 'node:path';
const file=path.join(process.cwd(),'database/design/option-b-corrected-track/canonical-ownership-specification-DRAFT.json');
const spec=JSON.parse(fs.readFileSync(file,'utf8'));
for(const t of spec.tables){if(t.ownership==='unresolved'){t.ownership='transition-dependent';t.classification='historical-transition-dependent';t.classificationJustification='Explicit source-reconciliation disposition: owner mapping and structural compatibility are required before activation.';t.exceptions=[...(t.exceptions??[]),'historical ownership mapping required'];}}
fs.writeFileSync(file,JSON.stringify(spec,null,2)+'\n');
