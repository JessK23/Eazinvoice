import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { verifySnapshot, inventoryPathFromArguments, EXPECTED_BRANCH, EXPECTED_HEAD, EXPECTED_REPOSITORY } from "../scripts/verify-acceptance-baseline.mjs";

function hash(file) { return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").toUpperCase(); }
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "eazinvoice-baseline-"));
  fs.mkdirSync(path.join(root, "database/migrations"), { recursive: true });
  fs.mkdirSync(path.join(root, "src"), { recursive: true });
  fs.writeFileSync(path.join(root, "src/file.js"), "export const ok = true;\n");
  const migration = "create table example(id int);\n";
  fs.writeFileSync(path.join(root, "database/migrations/006_business_audit_events.sql"), migration);
  fs.writeFileSync(path.join(root, "database/migrations/006_compliance_engine_foundation.sql"), migration);
  fs.writeFileSync(path.join(root, "database/migrations/032_tenant_authorization_isolated_candidate.sql"), migration);
  fs.writeFileSync(path.join(root, "database/migrations/033_team_member_invitations_isolated_candidate.sql"), migration);
  const manifest = { migrations: ["006_business_audit_events.sql", "006_compliance_engine_foundation.sql", "032_tenant_authorization_isolated_candidate.sql", "033_team_member_invitations_isolated_candidate.sql"] };
  fs.writeFileSync(path.join(root, "manifest.json"), JSON.stringify(manifest));
  const files = ["src/file.js", "manifest.json", "database/migrations/006_business_audit_events.sql", "database/migrations/006_compliance_engine_foundation.sql", "database/migrations/032_tenant_authorization_isolated_candidate.sql", "database/migrations/033_team_member_invitations_isolated_candidate.sql"];
  const inv = { schema_version:"eazinvoice.acceptance-baseline.v2", snapshot_status:"PROPOSED_NOT_APPROVED", repository:EXPECTED_REPOSITORY, branch:EXPECTED_BRANCH, head:EXPECTED_HEAD, scope_roots:["src","database"], authorized_post_snapshot_files:[], excluded_path_rules:["secret.txt"], files:files.map((p)=>({path:p,classification:"fixture",tracking:"untracked",hash:hash(path.join(root,p)),inclusion:"include",reason:"fixture"})), migrations:{manifest_path:"manifest.json",manifest_sha256:hash(path.join(root,"manifest.json")),ordered:files.slice(2).map((p,i)=>({order:i+1,path:p,hash:hash(path.join(root,p)),manifest_membership:true,inclusion:"include"}))} };
  const inventoryPath=path.join(root,"inventory.json"); fs.writeFileSync(inventoryPath, JSON.stringify(inv));
  return {root,inventoryPath,inv};
}
function run(mutator=()=>{}) { const f=fixture(); mutator(f); return {f, execute:()=>verifySnapshot({root:f.root,inventoryPath:f.inventoryPath,gitIdentity:{branch:EXPECTED_BRANCH,head:EXPECTED_HEAD}})}; }

test("valid snapshot and dirty-tree-compatible verification",()=>assert.equal(run().execute().status,"BASELINE INTEGRITY PASS"));
test("rejects modified included file",()=>assert.throws(()=>run((f)=>fs.appendFileSync(path.join(f.root,"src/file.js"),"x" )).execute(),/HASH_MISMATCH/));
test("rejects missing file and invalid hash",()=>assert.throws(()=>run((f)=>fs.unlinkSync(path.join(f.root,"src/file.js"))).execute(),/MISSING_FILE/));
test("rejects invalid JSON and unsupported schema",()=>{const f=fixture();fs.writeFileSync(f.inventoryPath,"{");assert.throws(()=>verifySnapshot({root:f.root,inventoryPath:f.inventoryPath}),/INVALID_JSON/);const g=fixture();g.inv.schema_version="v1";fs.writeFileSync(g.inventoryPath,JSON.stringify(g.inv));assert.throws(()=>verifySnapshot({root:g.root,inventoryPath:g.inventoryPath}),/UNSUPPORTED_SCHEMA/)});
test("rejects absolute and traversal paths",()=>{for(const bad of ["C:/x","../x"]){const r=run((f)=>{f.inv.files[0].path=bad;fs.writeFileSync(f.inventoryPath,JSON.stringify(f.inv));});assert.throws(()=>r.execute(),/ABSOLUTE_PATH|PATH_TRAVERSAL/)}});
test("rejects symlink, duplicate normalized paths and case collision",()=>{const s=run((f)=>fs.symlinkSync(path.join(f.root,"src/file.js"),path.join(f.root,"src/link.js")));s.f.inv.files.push({...s.f.inv.files[0],path:"src/link.js"});fs.writeFileSync(s.f.inventoryPath,JSON.stringify(s.f.inv));assert.throws(()=>s.execute(),/DUPLICATE_PATH|UNSAFE_FILE/);const c=run((f)=>{f.inv.files.push({...f.inv.files[0],path:"SRC/FILE.JS"});fs.writeFileSync(f.inventoryPath,JSON.stringify(f.inv));});assert.throws(()=>c.execute(),/DUPLICATE_PATH/) });
test("rejects excluded entry and missing hash",()=>{const r=run((f)=>{f.inv.files[0].path="secret.txt";f.inv.files[0].hash=hash(path.join(f.root,"src/file.js"));fs.writeFileSync(f.inventoryPath,JSON.stringify(f.inv));});assert.throws(()=>r.execute(),/EXCLUDED_PATH_INCLUDED/);const m=run((f)=>{delete f.inv.files[0].hash;fs.writeFileSync(f.inventoryPath,JSON.stringify(f.inv));});assert.throws(()=>m.execute(),/INVALID_HASH/) });
test("rejects missing, extra, duplicate, reordered and changed migrations",()=>{for(const change of ["missing","extra","duplicate","reorder","changed"]){const r=run((f)=>{if(change==="missing") fs.unlinkSync(path.join(f.root,"database/migrations/006_compliance_engine_foundation.sql"));if(change==="extra") f.inv.migrations.ordered.push({...f.inv.migrations.ordered[0],order:3,path:"database/migrations/007_extra.sql"});if(change==="duplicate") f.inv.migrations.ordered[1].path=f.inv.migrations.ordered[0].path;if(change==="reorder") f.inv.migrations.ordered.reverse();if(change==="changed") fs.appendFileSync(path.join(f.root,"database/migrations/006_business_audit_events.sql"),"changed");fs.writeFileSync(f.inventoryPath,JSON.stringify(f.inv));});assert.throws(()=>r.execute())}});
test("rejects changed manifest and incorrect identity",()=>{const r=run((f)=>fs.appendFileSync(path.join(f.root,"manifest.json"),"x"));assert.throws(()=>r.execute(),/MANIFEST_HASH_MISMATCH|HASH_MISMATCH/);const i=run();assert.throws(()=>verifySnapshot({root:i.f.root,inventoryPath:i.f.inventoryPath,gitIdentity:{branch:"wrong",head:EXPECTED_HEAD}}),/CURRENT_IDENTITY_MISMATCH/) });
test("does not regenerate hashes and permits authorized verifier files",()=>{const r=run((f)=>{f.inv.authorized_post_snapshot_files=["scripts/verify-acceptance-baseline.mjs"];fs.writeFileSync(f.inventoryPath,JSON.stringify(f.inv));});assert.equal(r.execute().status,"BASELINE INTEGRITY PASS");const before=r.f.inv.files[0].hash;fs.appendFileSync(path.join(r.f.root,"src/file.js"),"changed");assert.throws(()=>r.execute(),/HASH_MISMATCH/);assert.equal(r.f.inv.files[0].hash,before)});
test("rejects unexpected files in closed scope",()=>{const r=run((f)=>fs.writeFileSync(path.join(f.root,"src/unexpected.js"),"x"));assert.throws(()=>r.execute(),/UNEXPECTED_FILE/) });
test("selects the default inventory and explicit V3-style inventory",()=>{assert.equal(inventoryPathFromArguments([]),"docs/acceptance-baseline/BASELINE_FILE_MANIFEST_V2_PROPOSED.json");assert.equal(inventoryPathFromArguments(["--inventory","docs/acceptance-baseline/BASELINE_FILE_MANIFEST_V3_PROPOSED.json"]),"docs/acceptance-baseline/BASELINE_FILE_MANIFEST_V3_PROPOSED.json")});
test("rejects malformed inventory selection arguments",()=>{for(const args of [["--inventory"],["--inventory","a.json","--inventory","b.json"],["--bad","x"]])assert.throws(()=>inventoryPathFromArguments(args),/MISSING_INVENTORY_ARGUMENT|DUPLICATE_INVENTORY_ARGUMENT|UNKNOWN_OPTION/)});
test("rejects newly added sensitive-named source files instead of hiding them",()=>{for(const name of ["new-token-source.js","new-credential-source.js","new-secret-source.js","new-session-evidence-source.js"]){const r=run((f)=>fs.writeFileSync(path.join(f.root,"src",name),"export const harmless = true;\\n"));assert.throws(()=>r.execute(),/UNEXPECTED_FILE/)}}); 
test("preserves exact V3 exclusions without including disputed files",()=>{const v3=JSON.parse(fs.readFileSync(path.resolve("docs/acceptance-baseline/BASELINE_FILE_MANIFEST_V3_PROPOSED.json"),"utf8"));assert.equal(v3.files.some((e)=>e.path==="scripts/session-evidence.ps1"),false);assert.equal(v3.files.some((e)=>e.path==="tests/business-razorpay-credentials.test.js"),false);assert.equal(v3.excluded_path_rules.includes("scripts/session-evidence.ps1"),true);assert.equal(v3.excluded_path_rules.includes("tests/business-razorpay-credentials.test.js"),true)});
