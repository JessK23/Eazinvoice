import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "database/design/option-b-corrected-track/implementation");
const read = (f) => fs.readFileSync(path.join(dir, f), "utf8");
test("R3 user and company KYC candidates preserve independent ownership", () => {
  const u = read("user-kyc-schema-CANDIDATE-NOT-APPROVED.sql"); const c = read("company-kyc-schema-CANDIDATE-NOT-APPROVED.sql");
  assert.match(u, /user_id\s+text\s+NOT NULL\s+REFERENCES eazinvoice_users/); assert.doesNotMatch(u, /company_id/);
  assert.match(c, /company_id\s+text\s+NOT NULL/); assert.match(c, /FOREIGN KEY \(company_id, business_id\) REFERENCES eazinvoice_companies/);
});
test("R3 KYC lifecycle mutators are concrete, locked and non-public", () => {
  const s = read("kyc-lifecycle-mutators-CANDIDATE-NOT-APPROVED.sql");
  for (const n of ["eazinvoice_finalize_user_kyc_submission","eazinvoice_record_user_kyc_decision","eazinvoice_finalize_company_kyc_submission","eazinvoice_record_company_kyc_decision"]) assert.match(s, new RegExp(n));
  assert.match(s, /FOR UPDATE/); assert.match(s, /REVOKE ALL ON FUNCTION/); assert.match(s, /SECURITY INVOKER/); assert.match(s, /authority_ref IS NULL/);
});
test("R3 candidate hashes and dependency ordering are recorded", () => {
  const d = JSON.parse(fs.readFileSync(path.join(root, "database/design/option-b-corrected-track-dependencies-DRAFT.json"), "utf8"));
  for (const suffix of ["user-kyc-schema-CANDIDATE-NOT-APPROVED.sql","company-kyc-schema-CANDIDATE-NOT-APPROVED.sql","kyc-lifecycle-mutators-CANDIDATE-NOT-APPROVED.sql"]) { const u=d.units.find(x=>x.artifact.endsWith(suffix)); assert.ok(u); assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(root,"database/design",u.artifact))).digest("hex").toUpperCase(),u.sha256); }
  const m=JSON.parse(fs.readFileSync(path.join(root,"database/migration-manifest-026-034.json"),"utf8")); assert.equal(m.migrations.some(x=>x.includes("CANDIDATE")),false);
});
test("R3 preserves accounting boundary and migration lockout", () => {
  assert.match(fs.readFileSync(path.join(root,"scripts/migration-safety.mjs"),"utf8"),/execution is disabled/);
  assert.match(fs.readFileSync(path.join(root,"docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md"),"utf8"),/OWNER APPROVED/);
  assert.match(fs.readFileSync(path.join(root,"docs/EAZINVOICE-OPTION-B-REMAINING-IMPLEMENTATION-REGISTER.md"),"utf8"),/042\/052 historical KYC/);
});
