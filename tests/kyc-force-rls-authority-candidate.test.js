import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migration = await readFile("database/migrations/052_trusted_kyc_decision_authority_candidate.sql", "utf8");

test("KYC writer has function-only authority under FORCE RLS", () => {
  assert.match(migration, /CREATE ROLE eazinvoice_kyc_writer LOGIN NOSUPERUSER NOBYPASSRLS/);
  assert.match(migration, /CREATE ROLE eazinvoice_kyc_authority NOLOGIN NOSUPERUSER NOBYPASSRLS/);
  assert.match(migration, /REVOKE ALL ON public\.kyc_decisions, public\.kyc_effective_decisions, public\.kyc_verification_cases FROM eazinvoice_kyc_writer/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.eazinvoice_commit_kyc_decision[\s\S]*TO eazinvoice_kyc_writer/);
  assert.match(migration, /ALTER TABLE public\.kyc_effective_decisions FORCE ROW LEVEL SECURITY/);
});

test("authority policies are narrowly bound and the function is hardened", () => {
  assert.match(migration, /CREATE POLICY kyc_authority_cases[\s\S]*TO eazinvoice_kyc_authority[\s\S]*current_user = 'eazinvoice_kyc_authority'/);
  assert.match(migration, /CREATE POLICY kyc_authority_decisions[\s\S]*FOR ALL TO eazinvoice_kyc_authority/);
  assert.match(migration, /CREATE POLICY kyc_authority_effective_decisions[\s\S]*FOR ALL TO eazinvoice_kyc_authority/);
  assert.match(migration, /SECURITY DEFINER[\s\S]*SET search_path = pg_catalog, public[\s\S]*SET row_security = on/);
  assert.match(migration, /PERFORM 1 FROM public\.kyc_verification_cases c WHERE c\.id = p_case_id AND c\.business_id = p_business_id AND c\.user_id = p_subject_user_id/);
  assert.doesNotMatch(migration, /GRANT EXECUTE[\s\S]*TO PUBLIC/);
  assert.doesNotMatch(migration, /GRANT\s+.*BYPASSRLS/);
});

test("candidate remains outside the authoritative manifest", async () => {
  const manifest = await readFile("database/migration-manifest-026-034.json", "utf8");
  assert.doesNotMatch(manifest, /052_trusted_kyc_decision_authority_candidate/);
});
