import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const draft = path.join(root, "database", "design", "company-membership-entitlement-foundation-DRAFT-NOT-EXECUTABLE.sql");
const foundation = path.join(root, "database", "design", "canonical-company-foundation-DRAFT-NOT-EXECUTABLE.sql");

test("membership entitlement draft remains outside executable discovery", () => {
  assert.equal(fs.existsSync(draft), true);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "database", "migration-manifest-026-034.json"), "utf8"));
  assert.equal(manifest.migrations.includes(path.basename(draft)), false);
  assert.equal(fs.existsSync(path.join(root, "database", "migrations", path.basename(draft))), false);
});

test("membership draft preserves composite company ownership", () => {
  const sql = fs.readFileSync(draft, "utf8");
  assert.match(sql, /company_id text NOT NULL/);
  assert.match(sql, /business_id text NOT NULL/);
  assert.match(sql, /FOREIGN KEY \(company_id, business_id\)/g);
  assert.doesNotMatch(sql, /business_id\s*=\s*company_id/i);
  assert.doesNotMatch(sql, /BEGIN\s*;|COMMIT\s*;|ROLLBACK\s*;/i);
});

test("owner-approved per-company limits are encoded", () => {
  const sql = fs.readFileSync(draft, "utf8");
  assert.match(sql, /free.*standard.*pro.*business/s);
  assert.match(sql, /additional_member_limit = 0/);
  assert.match(sql, /plan = 'pro'.*additional_member_limit = 2/s);
  assert.match(sql, /plan = 'business'.*additional_member_limit = 4/s);
  assert.match(sql, /company_id, user_id/);
});

test("invitation security and lifecycle contract is represented", () => {
  const sql = fs.readFileSync(draft, "utf8");
  assert.match(sql, /token_hash text NOT NULL UNIQUE/);
  assert.match(sql, /invitation_status IN \('pending', 'accepted', 'revoked', 'expired', 'cancelled'\)/);
  assert.match(sql, /seat_reservation_id text NOT NULL/);
  assert.match(sql, /invited_email text NOT NULL/);
  assert.match(sql, /expires_at timestamptz NOT NULL/);
});

test("Phase 2B.1 identity foundation remains distinct and unchanged by membership draft", () => {
  const identity = fs.readFileSync(foundation, "utf8");
  const membership = fs.readFileSync(draft, "utf8");
  assert.match(identity, /eazinvoice_companies/);
  assert.match(identity, /FOREIGN KEY \(business_id\)/);
  assert.doesNotMatch(identity, /business_id\s*=\s*company_id/i);
  assert.match(membership, /eazinvoice_company_memberships|eazinvoice_companies/);
});

test("no-downgrade and account-lifecycle behavior remain design-only", () => {
  const doc = fs.readFileSync(path.join(root, "docs", "EAZINVOICE-OPTION-B-PHASE-2A-CANONICAL-TRACK-PREPARATION.md"), "utf8");
  const sql = fs.readFileSync(draft, "utf8");
  assert.match(doc, /Direct subscription downgrades are prohibited/);
  assert.match(sql, /No invitation delivery, authentication behavior or authorization activation/);
  assert.doesNotMatch(sql, /DELETE FROM|DROP TABLE|ALTER TABLE.*DROP/i);
});
