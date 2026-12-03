import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "database/design/option-b-corrected-track/implementation");
const read = (name) => fs.readFileSync(path.join(dir, name), "utf8");

test("owner-approved policy register is complete and non-operational", () => {
  const p = fs.readFileSync(path.join(root, "docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md"), "utf8");
  for (let i = 1; i <= 27; i++) assert.match(p, new RegExp(`FIN-${String(i).padStart(2, "0")}`));
  assert.match(p, /not migration or production authorization/i);
});

test("allocation candidate locks company financial records and rejects unsafe use", () => {
  const s = read("company-payment-allocation-integrity-CANDIDATE-NOT-APPROVED.sql");
  for (const token of ["FOR UPDATE", "company_id", "idempotency_key", "p_amount <= 0", "currency IS DISTINCT FROM", "balance_amount"]) assert.match(s, new RegExp(token.replace(/[()]/g, "\\$&")));
  assert.match(s, /pending refund|reservation/i);
});

test("financial candidates remain hashed and outside executable discovery", () => {
  const d = JSON.parse(fs.readFileSync(path.join(root, "database/design/option-b-corrected-track-dependencies-DRAFT.json"), "utf8"));
  for (const u of d.units.filter((x) => x.artifact.includes("CANDIDATE-NOT-APPROVED"))) {
    const actual = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "database/design", u.artifact))).digest("hex").toUpperCase();
    assert.equal(actual, u.sha256, u.artifact);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "database/migration-manifest-026-034.json"), "utf8"));
  assert.equal(manifest.migrations.some((x) => x.includes("CANDIDATE")), false);
});

test("migration safety lockout remains active", () => {
  const s = fs.readFileSync(path.join(root, "scripts/migration-safety.mjs"), "utf8");
  assert.match(s, /requireProtectedTrustAnchor/);
  assert.match(s, /execution is disabled/);
});

test("no automatic historical correction is introduced", () => {
  const files = fs.readdirSync(dir).filter((x) => x.includes("financial") || x.includes("payment") || x.includes("refund"));
  const text = files.map((x) => read(x)).join("\n");
  assert.doesNotMatch(text, /UPDATE\s+eazinvoice_invoices\s+SET\s+paid_amount\s*=\s*\(SELECT/i);
});
