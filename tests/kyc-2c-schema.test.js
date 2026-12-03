import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const sql = fs.readFileSync(new URL("../database/fixtures/kyc-2c-postgres.sql", import.meta.url), "utf8");

test("KYC-2C fixture is unregistered and defines all persistence tables", () => {
  for (const table of ["kyc_verification_cases", "kyc_consents", "kyc_provider_attempts", "kyc_evidence", "kyc_decisions", "kyc_provider_events"]) assert.match(sql, new RegExp(`CREATE TABLE ${table}`));
  assert.match(sql, /UNIQUE \(provider, external_event_id\)/);
  assert.doesNotMatch(sql, /migration-manifest|INSERT INTO eazinvoice_migrations/i);
});

test("KYC-2C fixture enables and forces RLS on every table", () => {
  for (const table of ["kyc_verification_cases", "kyc_consents", "kyc_provider_attempts", "kyc_evidence", "kyc_decisions", "kyc_provider_events"]) {
    assert.match(sql, new RegExp(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`));
    assert.match(sql, new RegExp(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`));
  }
  assert.match(sql, /app\.kyc_user_id/);
  assert.match(sql, /app\.business_id/);
});

test("KYC-2C fixture avoids raw secrets and makes decisions append-only", () => {
  assert.doesNotMatch(sql, /aadhaar_number|otp|access_token|provider_secret/i);
  assert.match(sql, /kyc_decisions_no_update/);
  assert.match(sql, /ERRCODE = '42501'/);
});
