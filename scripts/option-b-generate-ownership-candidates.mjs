import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;
export function validateIdentifier(value) { if (!IDENTIFIER.test(value)) throw new Error(`Unsafe SQL identifier: ${value}`); return value; }

function lineOf(source, index) { return source.slice(0,index).split(/\r?\n/).length; }
export function extractCatalog(sources) {
  const catalog = new Map();
  const tablePattern = /\b(CREATE TABLE(?: IF NOT EXISTS)?|ALTER TABLE(?: IF EXISTS)?)\s+(?:public\.)?([a-z_][a-z0-9_]*)/gi;
  for (const {relativePath, text} of sources) {
    let match;
    while ((match = tablePattern.exec(text))) {
      const qualified = match[0].match(/\bpublic\.([a-z_][a-z0-9_]*)/i);
      const table = validateIdentifier(qualified ? qualified[1] : match[2]);
      if (!qualified && table === 'public') continue;
      const row = catalog.get(table) ?? { table, createdBy: [], alteredBy: [], columns: new Set(), references: new Set(), unsupported: [] };
      const evidence = { path: relativePath, line: lineOf(text, match.index) };
      if (match[1].toUpperCase().startsWith('CREATE')) row.createdBy.push(evidence); else row.alteredBy.push(evidence);
      const end = text.indexOf(';', match.index);
      const block = text.slice(match.index, end < 0 ? text.length : end);
      for (const col of block.matchAll(/\b([a-z_][a-z0-9_]*)\s+(text|uuid|bigint|integer|numeric|boolean|jsonb|timestamptz|date|timestamp)\b/gi)) row.columns.add(`${col[1]}:${col[2].toLowerCase()}`);
      for (const ref of block.matchAll(/\bREFERENCES\s+(?:public\.)?([a-z_][a-z0-9_]*)/gi)) row.references.add(ref[1]);
      catalog.set(table,row);
    }
    if (/CREATE TABLE[\s\S]*\b(?:PARTITION|GENERATED ALWAYS|EXCLUDE USING)\b/i.test(text)) catalog.get([...catalog.keys()].find(k=>text.includes(k)))?.unsupported.push({path:relativePath, reason:'advanced SQL construct requires explicit review'});
  }
  return [...catalog.values()].sort((a,b)=>a.table.localeCompare(b.table)).map(row=>({...row,columns:[...row.columns].sort(),references:[...row.references].sort()}));
}

const overrides = Object.freeze({
  eazinvoice_users:{classification:'user-owned',ownership:'direct',user:['user_id'],justification:'individual account identity and User KYC subject'},
  eazinvoice_businesses:{classification:'parent-business-owned',ownership:'direct',business:['business_id'],justification:'parent business authority'},
  eazinvoice_business_profiles:{classification:'parent-business-owned',ownership:'direct',business:['business_id'],justification:'business profile source'},
  eazinvoice_companies:{classification:'company-owned',ownership:'direct',company:[],business:['business_id'],justification:'canonical company identity; dependent rows carry company_id'},
  eazinvoice_invoices:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'invoice is a company-owned financial record',unique:[['company_id','id']],foreign:[{columns:['company_id','customer_id'],target:'eazinvoice_customers',targetColumns:['company_id','id']}]},
  eazinvoice_customers:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'customer is company-owned',unique:[['company_id','id']]},
  eazinvoice_vendors:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'vendor is company-owned',unique:[['company_id','id']]},
  eazinvoice_payments:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'payment is company-owned',unique:[['company_id','id']]},
  eazinvoice_payment_allocations:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'allocation is company-owned and must bind payment and invoice to one company',unique:[['company_id','id']],foreign:[{columns:['company_id','payment_id'],target:'eazinvoice_payments',targetColumns:['company_id','id']},{columns:['company_id','invoice_id'],target:'eazinvoice_invoices',targetColumns:['company_id','id']}]},
  eazinvoice_purchase_orders:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'purchase order is company-owned',unique:[['company_id','id']]},
  eazinvoice_accounting_periods:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'accounting period is company-owned',unique:[['company_id','id']]},
  eazinvoice_ledger_accounts:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'ledger account is company-owned',unique:[['company_id','id']]},
  eazinvoice_ledger_entries:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'ledger entry is company-owned',unique:[['company_id','id']]},
  eazinvoice_ledger_transactions:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'ledger transaction is company-owned',unique:[['company_id','id']]},
  eazinvoice_journal_entries:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'journal entry is company-owned',unique:[['company_id','id']]},
  eazinvoice_journal_lines:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'journal line is company-owned',unique:[['company_id','id']],foreign:[{columns:['company_id','journal_id'],target:'eazinvoice_journal_entries',targetColumns:['company_id','id']},{columns:['company_id','account_id'],target:'eazinvoice_ledger_accounts',targetColumns:['company_id','id']}]},
  eazinvoice_user_kyc_profiles:{classification:'user-owned',ownership:'direct',user:['user_id'],justification:'User KYC is account-scoped'},
  eazinvoice_company_kyc_profiles:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'Company KYC is workspace-scoped'},
  eazinvoice_company_kyc_submissions:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'Company KYC submission subject'},
  eazinvoice_company_kyc_decisions:{classification:'company-owned',ownership:'direct',company:['company_id'],business:['business_id'],justification:'Company KYC decision subject'},
  eazinvoice_audit_events:{classification:'global',ownership:'specialized-authority',justification:'global audit infrastructure'},
  eazinvoice_global_security_audit_events:{classification:'global',ownership:'specialized-authority',justification:'global security audit infrastructure'}
});

export const GROUP_A_RESOURCES = Object.freeze([
  'eazinvoice_customers','eazinvoice_vendors','eazinvoice_invoices','eazinvoice_invoice_items','eazinvoice_payments','eazinvoice_payment_allocations','eazinvoice_purchase_orders','eazinvoice_purchase_order_items','eazinvoice_vendor_bills','eazinvoice_credit_notes','eazinvoice_vendor_credits','eazinvoice_customer_refunds','eazinvoice_vendor_refunds','eazinvoice_payment_reversals','eazinvoice_vendor_payment_reversals','eazinvoice_payment_refund_reservations','eazinvoice_candidate_allocation_reversals','eazinvoice_candidate_payment_reversals','eazinvoice_candidate_refund_events','eazinvoice_ledger_accounts','eazinvoice_ledger_entries','eazinvoice_ledger_transactions','eazinvoice_journal_entries','eazinvoice_journal_lines','eazinvoice_financial_events','eazinvoice_financial_divergence_checks','eazinvoice_accounting_periods','eazinvoice_accounting_period_history','eazinvoice_financial_years','eazinvoice_year_end_closes','eazinvoice_year_end_close_history','eazinvoice_opening_balance_sets','eazinvoice_opening_balance_details','eazinvoice_bank_accounts','eazinvoice_bank_statement_import_batches','eazinvoice_bank_statement_lines','eazinvoice_bank_reconciliation_matches','eazinvoice_tax_registrations','eazinvoice_tds_transactions','eazinvoice_transaction_compliance_snapshots'
]);

export function buildSpecification(catalog) {
  const tables = catalog.map(row => {
    const o = overrides[row.table] ?? { classification:'historical-transition-dependent', ownership:'transition-dependent', justification:'source requires explicit historical mapping and structural review before activation' };
    return { table:row.table, sourceEvidence:{createdBy:row.createdBy, alteredBy:row.alteredBy}, classification:o.classification, classificationJustification:o.justification, ownership:o.ownership, requiredOwnership:{userId:o.user??[], businessId:o.business??[], companyId:o.company??[]}, requiredCompositeUniqueKeys:o.unique??[], requiredCompositeForeignKeys:o.foreign??[], immutability:{required:o.ownership==='direct'&&o.classification==='company-owned', mechanism:o.ownership==='direct'?'candidate ownership trigger':'explicit owner decision required'}, historicalAuditChecks:['missing owner','orphaned parent','cross-company reference','ambiguous mapping'], dependencies:row.references, exceptions:row.unsupported };
  });
  return { version:1, status:'design-only', execution:'disabled', identityRules:['user_id != business_id','business_id != company_id','no default-company inference'], tables };
}

export function buildGroupAReport(spec, catalog) {
  const byName = new Map(catalog.map(row => [row.table, row]));
  const rows = GROUP_A_RESOURCES.map(table => {
    const source = byName.get(table);
    const item = spec.tables.find(row => row.table === table);
    const company = item?.requiredOwnership?.companyId ?? [];
    const direct = item?.classification === 'company-owned' && item?.ownership === 'direct' && company.length > 0;
    return {
      resource: table,
      sourcePresent: Boolean(source?.createdBy?.length || source?.alteredBy?.length),
      sourceEvidence: { createdBy: source?.createdBy ?? [], alteredBy: source?.alteredBy ?? [] },
      disposition: item?.ownership ?? 'missing-spec-entry',
      classification: item?.classification ?? 'missing-spec-entry',
      ownershipColumnsRequired: company,
      ownershipColumnsSource: (source?.columns ?? []).filter(column => /^(company_id|business_id|owner_user_id):/.test(column)),
      compositeUniqueKeys: item?.requiredCompositeUniqueKeys ?? [],
      compositeForeignKeys: item?.requiredCompositeForeignKeys ?? [],
      immutability: item?.immutability ?? { required: false, mechanism: 'not specified' },
      historicalAudit: item?.historicalAuditChecks ?? [],
      structuralStatus: direct ? 'structurally specified; activation deferred' : 'structural blocker remains'
    };
  });
  const resolved = rows.filter(row => row.structuralStatus.startsWith('structurally specified')).length;
  return { version:1, execution:'disabled', group:'A', required:GROUP_A_RESOURCES.length, reviewed:rows.length, resolved, unresolved:rows.length-resolved, rows, notes:['Structural specification is separate from historical population and live verification.','Candidate-only resources and business_id-only historical resources remain blocked until an explicit ownership decision is recorded.'] };
}

function readSources(root) { const dirs=[path.join(root,'database','migrations'),path.join(root,'database','design','option-b-corrected-track','implementation')]; const files=dirs.flatMap(dir=>fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).map(f=>({relativePath:path.relative(root,path.join(dir,f)).replaceAll('\\','/'),text:fs.readFileSync(path.join(dir,f),'utf8')}))); return files; }
function sqlFor(spec) {
  const direct=spec.tables.filter(t=>t.classification==='company-owned'&&t.requiredOwnership.companyId.length);
  const names=direct.map(t=>t.table);
  const q=n=>validateIdentifier(n);
  const groupACompanyColumns = GROUP_A_RESOURCES.map(q);
  const childParents = new Map([
    ['eazinvoice_invoice_items','eazinvoice_invoices'],
    ['eazinvoice_purchase_order_items','eazinvoice_purchase_orders'],
    ['eazinvoice_payment_allocations','eazinvoice_payments'],
    ['eazinvoice_vendor_bills','eazinvoice_vendors'],
    ['eazinvoice_credit_notes','eazinvoice_invoices'],
    ['eazinvoice_vendor_credits','eazinvoice_vendor_bills'],
    ['eazinvoice_customer_refunds','eazinvoice_payments'],
    ['eazinvoice_vendor_refunds','eazinvoice_vendor_bills'],
    ['eazinvoice_payment_reversals','eazinvoice_payments'],
    ['eazinvoice_vendor_payment_reversals','eazinvoice_vendor_bills'],
    ['eazinvoice_payment_refund_reservations','eazinvoice_payments'],
    ['eazinvoice_candidate_allocation_reversals','eazinvoice_payment_allocations'],
    ['eazinvoice_candidate_payment_reversals','eazinvoice_payments'],
    ['eazinvoice_candidate_refund_events','eazinvoice_payments'],
    ['eazinvoice_accounting_period_history','eazinvoice_accounting_periods'],
    ['eazinvoice_year_end_closes','eazinvoice_financial_years'],
    ['eazinvoice_year_end_close_history','eazinvoice_year_end_closes'],
    ['eazinvoice_opening_balance_details','eazinvoice_opening_balance_sets'],
    ['eazinvoice_bank_statement_import_batches','eazinvoice_bank_accounts'],
    ['eazinvoice_bank_statement_lines','eazinvoice_bank_statement_import_batches'],
    ['eazinvoice_bank_reconciliation_matches','eazinvoice_bank_accounts'],
    ['eazinvoice_tds_transactions','eazinvoice_vendor_bills'],
    ['eazinvoice_transaction_compliance_snapshots','eazinvoice_financial_events'],
    ['eazinvoice_financial_divergence_checks','eazinvoice_financial_events']
  ]);
  // Generic inherited-parent relationships are intentionally not emitted here.
  // A valid relationship requires source-verified child reference columns and a
  // matching unique parent key; unresolved mappings remain validator blockers.
  childParents.clear();
  const prereq=`-- CANDIDATE ONLY; generated deterministically; execution disabled.\n-- Structural preparation is separate from historical population and activation.\n${groupACompanyColumns.map(n=>`ALTER TABLE IF EXISTS ${n} ADD COLUMN IF NOT EXISTS company_id text;`).join('\n')}\nDO $$ DECLARE t text; required text[] := ARRAY[${names.map(n=>`'${n}'`).join(',')}]; BEGIN FOREACH t IN ARRAY required LOOP IF to_regclass('public.'||t) IS NULL THEN RAISE EXCEPTION 'Missing required ownership table: %',t USING ERRCODE='42P01'; END IF; END LOOP; END $$;\n${groupACompanyColumns.map(n=>`DO $$ BEGIN IF to_regclass('public.${n}') IS NOT NULL THEN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'candidate_${n}_company_fk') THEN ALTER TABLE ${n} ADD CONSTRAINT candidate_${n}_company_fk FOREIGN KEY (company_id) REFERENCES eazinvoice_companies(id) NOT VALID; END IF; END IF; END $$;`).join('\n')}\n${[...childParents].map(([child,parent])=>`DO $$ BEGIN IF to_regclass('public.${child}') IS NOT NULL AND to_regclass('public.${parent}') IS NOT NULL THEN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'candidate_${child}_parent_company_fk') THEN ALTER TABLE ${child} ADD CONSTRAINT candidate_${child}_parent_company_fk FOREIGN KEY (company_id) REFERENCES ${parent}(company_id) NOT VALID; END IF; END IF; END $$;`).join('\n')}\n`;
  const uniqueStatements = spec.tables.flatMap(t => (t.requiredCompositeUniqueKeys ?? []).map(key => `ALTER TABLE ${q(t.table)} ADD CONSTRAINT candidate_${q(t.table)}_${key.join('_')}_uq UNIQUE(${key.map(q).join(',')});`));
  const foreignStatements = spec.tables.flatMap(t => (t.requiredCompositeForeignKeys ?? []).map(fk => `ALTER TABLE ${q(t.table)} ADD CONSTRAINT candidate_${q(t.table)}_${fk.columns.join('_')}_fk FOREIGN KEY(${fk.columns.map(q).join(',')}) REFERENCES ${q(fk.target)}(${fk.targetColumns.map(q).join(',')}) NOT VALID;`));
  const composite=`-- CANDIDATE ONLY; generated from the maintained ownership specification.\nDO $$ BEGIN IF to_regclass('public.eazinvoice_invoices') IS NULL OR to_regclass('public.eazinvoice_customers') IS NULL THEN RAISE EXCEPTION 'Composite ownership prerequisite missing' USING ERRCODE='42P01'; END IF; END $$;\n${uniqueStatements.join('\n')}\n${foreignStatements.join('\n')}\n`;
  const audit=direct.flatMap(t=>[`-- ${q(t.table)}\nSELECT '${q(t.table)}' AS table_name, count(*) AS missing_company_rows FROM ${q(t.table)} WHERE company_id IS NULL;`,`SELECT '${q(t.table)}' AS table_name, count(*) AS orphan_parent_rows FROM ${q(t.table)} x LEFT JOIN eazinvoice_companies c ON c.id=x.company_id AND c.business_id=x.business_id WHERE x.company_id IS NOT NULL AND c.id IS NULL;`]).join('\n');
  const immutable=`-- CANDIDATE ONLY; activation follows controlled historical population.\nCREATE OR REPLACE FUNCTION eazinvoice_candidate_ownership_immutable() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$ BEGIN IF NEW.company_id IS DISTINCT FROM OLD.company_id OR NEW.business_id IS DISTINCT FROM OLD.business_id THEN RAISE EXCEPTION 'Ownership is immutable' USING ERRCODE='42501'; END IF; RETURN NEW; END $$;\n`+direct.map(t=>`CREATE TRIGGER candidate_${q(t.table)}_ownership_immutable BEFORE UPDATE ON ${q(t.table)} FOR EACH ROW EXECUTE FUNCTION eazinvoice_candidate_ownership_immutable();`).join('\n')+'\n';
  const enforce=direct.map(t=>`ALTER TABLE ${q(t.table)} ALTER COLUMN company_id SET NOT NULL;`).join('\n')+'\n';
  return {prerequisites:prereq,composite, audit, immutable, enforcement:enforce, directCount:names.length};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root=process.cwd(), out=path.join(root,'database','design','option-b-corrected-track');
  const catalog=extractCatalog(readSources(root));
  fs.writeFileSync(path.join(out,'canonical-ownership-source-catalog.json'),JSON.stringify({version:1,source:'historical migrations and corrected candidates',execution:'discovery-only',tables:catalog},null,2)+'\n');
  const specPath=path.join(out,'canonical-ownership-specification-DRAFT.json');
  if(!fs.existsSync(specPath)) throw new Error('Maintained ownership specification is required; generator will not create decisions.');
  const spec=JSON.parse(fs.readFileSync(specPath,'utf8')); const generated=sqlFor(spec); const dir=path.join(out,'generated');fs.mkdirSync(dir,{recursive:true}); for(const [name,text] of Object.entries({ '01-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql':generated.prerequisites,'02-composite-constraints-CANDIDATE-NOT-APPROVED.sql':generated.composite,'03-historical-audit-CANDIDATE-NOT-APPROVED.sql':generated.audit,'04-ownership-immutability-CANDIDATE-NOT-APPROVED.sql':generated.immutable,'05-final-enforcement-CANDIDATE-NOT-APPROVED.sql':generated.enforcement}))fs.writeFileSync(path.join(dir,name),text);
  const groupA=buildGroupAReport(spec,catalog); fs.writeFileSync(path.join(root,'docs','EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-GROUP-A-MATRIX.json'),JSON.stringify(groupA,null,2)+'\n');
  const report={version:1,execution:'disabled',counts:{tables:spec.tables.length,directCompanyOwnership:generated.directCount,transitionDependent:spec.tables.filter(t=>t.ownership==='transition-dependent').length,generatedUnits:5},missingRequiredObjects:spec.tables.filter(t=>t.ownership==='transition-dependent').map(t=>t.table),unsupportedConstructs:spec.tables.flatMap(t=>t.exceptions),remainingHistoricalRequirements:['approved mapping','controlled population','constraint validation']};fs.writeFileSync(path.join(root,'docs','EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-ACCEPTANCE.json'),JSON.stringify(report,null,2)+'\n'); }
