import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const draft = path.join(root, "database", "design", "canonical-company-foundation-DRAFT-NOT-EXECUTABLE.sql");

test("canonical company draft is outside executable migration discovery", () => {
  assert.equal(fs.existsSync(draft), true);
  assert.equal(fs.existsSync(path.join(root, "database", "migrations", path.basename(draft))), false);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "database", "migration-manifest-026-034.json"), "utf8"));
  assert.equal(manifest.migrations.includes(path.basename(draft)), false);
});

test("draft preserves distinct business and company identities", () => {
  const sql = fs.readFileSync(draft, "utf8");
  assert.match(sql, /id text PRIMARY KEY/);
  assert.match(sql, /business_id text NOT NULL/);
  assert.match(sql, /FOREIGN KEY \(business_id\) REFERENCES eazinvoice_businesses\(id\)/);
  assert.doesNotMatch(sql, /CHECK\s*\([^)]*business_id\s*=\s*company_id/i);
  assert.doesNotMatch(sql, /BEGIN\s*;|COMMIT\s*;|ROLLBACK\s*;/i);
});

test("draft defines company membership and one active main company per business", () => {
  const sql = fs.readFileSync(draft, "utf8");
  assert.match(sql, /CREATE TABLE eazinvoice_business_memberships/);
  assert.match(sql, /CREATE TABLE eazinvoice_company_memberships/);
  assert.match(sql, /eazinvoice_companies_one_main_idx/);
  assert.match(sql, /is_main boolean NOT NULL/);
  assert.match(sql, /company_id, business_id/);
});

test("owner-approved no-downgrade policy is documented", () => {
  const doc = fs.readFileSync(path.join(root, "docs", "EAZINVOICE-OPTION-B-PHASE-2A-CANONICAL-TRACK-PREPARATION.md"), "utf8");
  assert.match(doc, /Direct subscription downgrades are prohibited/);
  assert.match(doc, /Free → Standard\/Pro\/Business/);
  assert.match(doc, /expired-account access and grace-period behavior require separate approval/);
});
