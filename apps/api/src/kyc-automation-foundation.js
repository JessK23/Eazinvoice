const CASE_STATES = new Set([
  "not_started", "consent_pending", "verification_in_progress", "evidence_complete",
  "exception_review", "failed", "expired",
]);
const CHECK_OUTCOMES = new Set(["verified", "mismatch", "unavailable", "not_applicable", "pending"]);
const DECISIONS = new Set(["pending", "approved", "rejected", "manual_review_required"]);
const OUTCOMES = new Set(["verified", "mismatch", "not_found", "unavailable", "expired", "consent_required", "consent_withdrawn", "provider_error"]);

const transitions = new Map([
  ["not_started", new Set(["consent_pending", "failed"])],
  ["consent_pending", new Set(["verification_in_progress", "failed", "expired"])],
  ["verification_in_progress", new Set(["evidence_complete", "exception_review", "failed", "expired"])],
  ["evidence_complete", new Set(["exception_review", "failed", "expired"])],
  ["exception_review", new Set(["verification_in_progress", "failed", "expired"])],
  ["failed", new Set(["consent_pending", "verification_in_progress"])],
  ["expired", new Set(["consent_pending"])],
]);

function text(value) { return String(value ?? "").trim(); }
function assertOutcome(value) { if (!OUTCOMES.has(value)) throw new Error(`Invalid verification outcome: ${value}`); }

export function createKycCase({ id, userId, businessId, subscriberType }) {
  if (!text(id) || !text(userId)) throw new Error("KYC case requires userId and id");
  return { id, userId, businessId: text(businessId) || null, subscriberType: text(subscriberType) || "individual", state: "not_started", decision: "pending", checks: [], evidence: [], version: 1 };
}

export function transitionKycCase(kycCase, nextState) {
  if (!CASE_STATES.has(nextState)) throw new Error(`Invalid KYC case state: ${nextState}`);
  if (kycCase.state !== nextState && !transitions.get(kycCase.state)?.has(nextState)) throw new Error(`Invalid KYC transition: ${kycCase.state} -> ${nextState}`);
  return { ...kycCase, state: nextState, version: kycCase.version + 1 };
}

export function recordVerificationCheck(kycCase, { provider, checkType, outcome, evidenceRef = null, checkedAt = new Date().toISOString() }) {
  assertOutcome(outcome);
  if (!text(provider) || !text(checkType)) throw new Error("Verification check requires provider and checkType");
  return { ...kycCase, checks: [...kycCase.checks, { provider, checkType, outcome, evidenceRef, checkedAt }], version: kycCase.version + 1 };
}

export function recordConsent({ id, userId, businessId, provider, purpose, version, grantedAt, expiresAt }) {
  if (!text(id) || !text(userId) || !text(provider) || !text(purpose) || !text(version)) throw new Error("Incomplete KYC consent");
  return { id, userId, businessId: text(businessId) || null, provider, purpose, version, grantedAt, expiresAt, withdrawnAt: null, evidenceRef: null };
}

export function withdrawConsent(consent, withdrawnAt = new Date().toISOString()) { return { ...consent, withdrawnAt }; }
export function consentIsValid(consent, now = Date.now()) {
  if (!consent || consent.withdrawnAt) return false;
  const expiry = Date.parse(consent.expiresAt || "");
  return Boolean(consent.grantedAt) && (!Number.isFinite(expiry) || expiry > now);
}

export function decideKyc({ kycCase, requiredChecks = [], consents = [], now = Date.now() }) {
  const validConsent = consents.some((consent) => consentIsValid(consent, now));
  if (!validConsent) return { decision: "manual_review_required", reason: "consent_required" };
  const checks = new Map(kycCase.checks.map((check) => [check.checkType, check]));
  if (requiredChecks.some((type) => !checks.has(type))) return { decision: "pending", reason: "missing_mandatory_evidence" };
  if (kycCase.checks.some((check) => check.outcome === "unavailable" || check.outcome === "provider_error")) return { decision: "manual_review_required", reason: "provider_unavailable" };
  if (kycCase.checks.some((check) => check.outcome === "mismatch" || check.outcome === "not_found")) return { decision: "rejected", reason: "verification_mismatch" };
  if (requiredChecks.some((type) => checks.get(type)?.outcome !== "verified")) return { decision: "pending", reason: "checks_incomplete" };
  return { decision: "approved", reason: "all_required_checks_verified" };
}

export function createMockVerificationProvider({ name = "mock", scenarios = {}, allowMock = false } = {}) {
  if (!allowMock || process.env.NODE_ENV === "production") throw new Error("Mock KYC providers are test-only");
  return Object.freeze({
    name,
    async verify({ checkType }) {
      const outcome = scenarios[checkType] || "verified";
      if (outcome === "timeout") throw Object.assign(new Error("Provider timeout"), { code: "PROVIDER_TIMEOUT" });
      if (outcome === "unavailable") throw Object.assign(new Error("Provider unavailable"), { code: "PROVIDER_UNAVAILABLE" });
      if ([...OUTCOMES].includes(outcome)) return { outcome, provider: name };
      throw new Error("Unsupported mock scenario");
    },
  });
}

export function createKycAuditEvent({ caseId, userId, businessId, action, outcome, metadata = {} }) {
  if (!text(caseId) || !text(userId) || !text(action)) throw new Error("Incomplete KYC audit event");
  return { caseId, userId, businessId: text(businessId) || null, action, outcome: outcome || null, metadata: redactKycMetadata(metadata), createdAt: new Date().toISOString() };
}

export function redactKycMetadata(metadata = {}) {
  const forbidden = /aadhaar|otp|token|secret|password|access[_-]?key|connection/i;
  return Object.fromEntries(Object.entries(metadata).filter(([key]) => !forbidden.test(key)));
}

export const KYC_CASE_STATES = Object.freeze([...CASE_STATES]);
export const KYC_CHECK_OUTCOMES = Object.freeze([...CHECK_OUTCOMES]);
export const KYC_DECISIONS = Object.freeze([...DECISIONS]);
export const KYC_VERIFICATION_OUTCOMES = Object.freeze([...OUTCOMES]);
