import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hasAuthoritativeOnlineKycVerification } from "../apps/api/src/profile-requirements.js";

const serverSource = fs.readFileSync("apps/api/src/server.js", "utf8");
const adminSource = fs.readFileSync("apps/web/admin.js", "utf8");

test("manual KYC approval is fail-closed at the API boundary", () => {
  assert.match(serverSource, /code:\s*"ONLINE_VERIFICATION_REQUIRED"/);
  assert.match(serverSource, /if \(action === "approve"\)/);
  assert.doesNotMatch(
    serverSource,
    /kycStatus:\s*action === "approve" \? "verified"/
  );
});

test("admin KYC UI does not expose a manual approve action", () => {
  assert.doesNotMatch(adminSource, /data-kyc-approve/);
  assert.doesNotMatch(adminSource, /reviewKyc\([^\n]*"approve"/);
  assert.match(adminSource, /authoritative online verification/);
});

test("unsupported manual review actions are rejected explicitly", () => {
  assert.match(serverSource, /code:\s*"UNSUPPORTED_KYC_REVIEW_ACTION"/);
  assert.match(serverSource, /if \(action !== "reject"\)/);
});

test("legacy verified status cannot establish authoritative KYC eligibility", () => {
  assert.equal(hasAuthoritativeOnlineKycVerification({ kycStatus: "verified", reviewStatus: "approved" }), false);
  assert.equal(hasAuthoritativeOnlineKycVerification({
    kycStatus: "verified",
    authoritativeKycVerification: {
      state: "verified",
      source: "online_provider",
      evidenceValid: true,
      consentValid: true,
    },
  }), true);
});

test("server initializes the authoritative KYC repository for PostgreSQL storage", () => {
  assert.match(serverSource, /createKycPersistenceService\(\{ pool: getPostgresPool\(\) \}\)/);
  assert.match(serverSource, /options\.authoritativeKycStateRepository/);
});
