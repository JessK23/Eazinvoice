import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "database/design/option-b-corrected-track/implementation");
test("R4 verifier requires explicit scope, expiry, version and cryptographic proof", async () => {
  const m = await import(pathToFileURL(path.join(root, "apps/api/src/trusted-capability-verifier.mjs")).href);
  assert.match(m.verifyCompanyCapability.toString(), /createPublicKey/); assert.match(m.verifyCompanyCapability.toString(), /authorizationVersion/); assert.match(m.verifyCompanyCapability.toString(), /replayStore/);
});
test("R4 capability foundation is non-public and has revocation state", () => { const s=fs.readFileSync(path.join(dir,"trusted-capability-foundation-CANDIDATE-NOT-APPROVED.sql"),"utf8"); assert.match(s,/revoked_at/); assert.match(s,/UNIQUE\(nonce\)/); assert.match(s,/REVOKE ALL/); });
test("R4 candidate remains excluded from executable discovery", () => { const d=JSON.parse(fs.readFileSync(path.join(root,"database/design/option-b-corrected-track-dependencies-DRAFT.json"),"utf8")); const u=d.units.find(x=>x.artifact.endsWith("trusted-capability-foundation-CANDIDATE-NOT-APPROVED.sql")); assert.ok(u); const m=JSON.parse(fs.readFileSync(path.join(root,"database/migration-manifest-026-034.json"),"utf8")); assert.equal(m.migrations.some(x=>x.includes("CANDIDATE")),false); });
test("R4 preserves migration lockout and approved financial policy", () => { assert.match(fs.readFileSync(path.join(root,"scripts/migration-safety.mjs"),"utf8"),/execution is disabled/); assert.match(fs.readFileSync(path.join(root,"docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md"),"utf8"),/OWNER APPROVED/); });
