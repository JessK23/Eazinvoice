import test from "node:test";
import assert from "node:assert/strict";
import { resolveAccountActivationRequirements, resolveBusinessRegistrationRequirements } from "../apps/api/src/profile-requirements.js";

const profile = { name: "Jess", email: "jess@example.test", phone: "+911234567890" };
const verified = {
  id: "biz-a",
  name: "Example Co",
  businessType: "company",
  entityType: "company",
  legalStructure: "private_limited",
  panNumber: "ABCDE1234F",
  gstNumber: "22AAAAA0000A1Z5",
  registrationNumber: "U12345MH2020PTC000001",
  kycStatus: "verified",
  authoritativeKycVerification: {
    currentState: "verified",
    source: "online_provider",
    evidenceValid: true,
    consentValid: true,
    manualOverride: false,
  },
};

test("existing users are incomplete without authoritative online evidence", () => {
  const result = resolveAccountActivationRequirements({ user: profile, companies: [{ ...verified, authoritativeKycVerification: { ...verified.authoritativeKycVerification, currentState: "pending_review" } }] });
  assert.equal(result.complete, false);
  assert.equal(result.status, "activation_required");
});

test("administrator status does not exempt an incomplete account", () => {
  const result = resolveAccountActivationRequirements({
    user: { ...profile, role: "super_admin", isAdmin: true },
    companies: [{ ...verified, authoritativeKycVerification: { ...verified.authoritativeKycVerification, manualOverride: true } }],
  });
  assert.equal(result.complete, false);
  assert.equal(result.policy, "universal_no_exemption");
});

test("legacy verified status alone is insufficient", () => {
  const result = resolveAccountActivationRequirements({
    user: profile,
    companies: [{ ...verified, authoritativeKycVerification: { currentState: "verified", source: "manual", evidenceValid: false, consentValid: false } }],
  });
  assert.equal(result.complete, false);
});

test("authoritative verification and complete profile activate a company", () => {
  const result = resolveAccountActivationRequirements({ user: profile, companies: [verified] });
  assert.equal(result.complete, true);
  assert.equal(result.status, "active");
});

test("each company is evaluated independently", () => {
  const result = resolveAccountActivationRequirements({ user: profile, companies: [verified, { ...verified, id: "biz-b", authoritativeKycVerification: { ...verified.authoritativeKycVerification, currentState: "pending_review" } }] });
  assert.equal(result.complete, false);
  assert.equal(result.companies[0].complete, true);
  assert.equal(result.companies[1].complete, false);
});

test("legal structures resolve to the mandatory registration contract", () => {
  assert.deepEqual(resolveBusinessRegistrationRequirements({ entityType: "company", legalStructure: "llp" }).requiredIdentifiers, ["legalStructure", "entityPan", "llpin", "gstNumber"]);
  assert.deepEqual(resolveBusinessRegistrationRequirements({ entityType: "company", legalStructure: "private_limited" }).requiredIdentifiers, ["legalStructure", "entityPan", "cin", "gstNumber"]);
  assert.deepEqual(resolveBusinessRegistrationRequirements({ entityType: "company", legalStructure: "proprietorship" }).requiredIdentifiers, ["legalStructure", "entityPan", "udyamNumber", "gstNumber"]);
  assert.deepEqual(resolveBusinessRegistrationRequirements({ entityType: "consultant", legalStructure: "consultant" }).requiredIdentifiers, ["personalPan", "aadhaarLast4"]);
  assert.deepEqual(resolveBusinessRegistrationRequirements({ entityType: "freelancer", legalStructure: "freelancer" }).requiredIdentifiers, ["personalPan", "aadhaarLast4"]);
  assert.deepEqual(resolveBusinessRegistrationRequirements({ entityType: "contractor", legalStructure: "contractor" }).requiredIdentifiers, ["personalPan", "aadhaarLast4"]);
});

test("individual entity KYC requires Aadhaar last four digits without storing a full number", () => {
  const result = resolveAccountActivationRequirements({
    user: { ...profile, panNumber: "ABCDE1234F" },
    companies: [{ entityType: "contractor", legalStructure: "contractor", name: "Services", businessType: "contractor", panNumber: "ABCDE1234F" }],
  });
  assert.deepEqual(result.companies[0].missingIdentifiers, ["aadhaarLast4"]);
  assert.equal(result.complete, false);
  assert.equal(resolveBusinessRegistrationRequirements({ entityType: "contractor", legalStructure: "contractor" }).requiredIdentifiers.includes("aadhaarNumber"), false);
});

test("organizational activation requires legal structure selection", () => {
  const result = resolveAccountActivationRequirements({
    user: profile,
    companies: [{ ...verified, legalStructure: "" }],
  });
  assert.deepEqual(result.companies[0].missingIdentifiers, ["legalStructure"]);
  assert.equal(result.complete, false);
});
