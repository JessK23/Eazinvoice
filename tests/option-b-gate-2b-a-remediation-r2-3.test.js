import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "database/design/option-b-corrected-track/implementation");
const s = fs.readFileSync(path.join(dir, "company-financial-mutators-CANDIDATE-NOT-APPROVED.sql"), "utf8");
test("R2.3 mutators implement reversal, refund completion and payment reversal", () => {
  for (const name of ["eazinvoice_reverse_allocation_atomically", "eazinvoice_complete_refund_atomically", "eazinvoice_reverse_payment_atomically"]) assert.match(s, new RegExp(name));
  for (const token of ["FOR UPDATE", "idempotency_key", "status='completed'", "balance_amount=balance_amount+p_amount", "REVOKE ALL ON FUNCTION"]) assert.match(s, new RegExp(token.replace(/[()'=+]/g, "\\$&")));
});
test("R2.3 preserves reservation states and prevents duplicate effects", () => {
  assert.match(s, /requested','pending','processing','uncertain','reconciliation_required/);
  assert.match(s, /UNIQUE\(company_id, idempotency_key\)/);
  assert.match(s, /UNIQUE\(company_id, provider_event_id\)/);
});
test("R2.3 candidate is hashed and excluded from executable discovery", () => {
  const descriptor = JSON.parse(fs.readFileSync(path.join(root, "database/design/option-b-corrected-track-dependencies-DRAFT.json"), "utf8"));
  const unit = descriptor.units.find((x) => x.artifact.endsWith("company-financial-mutators-CANDIDATE-NOT-APPROVED.sql"));
  assert.ok(unit); assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "database/design", unit.artifact))).digest("hex").toUpperCase(), unit.sha256);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "database/migration-manifest-026-034.json"), "utf8"));
  assert.equal(manifest.migrations.some((x) => x.includes("CANDIDATE")), false);
});
test("R2.3 keeps migration lockout and policy boundary", () => {
  assert.match(fs.readFileSync(path.join(root, "scripts/migration-safety.mjs"), "utf8"), /execution is disabled/);
  assert.match(fs.readFileSync(path.join(root, "docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md"), "utf8"), /OWNER APPROVED/);
});
