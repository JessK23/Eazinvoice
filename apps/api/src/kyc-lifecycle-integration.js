export const KYC_LIFECYCLE = Object.freeze({
  NOT_STARTED: "not_started",
  IN_PROGRESS: "in_progress",
  PENDING_REVIEW: "pending_review",
  VERIFIED: "verified",
  REJECTED: "rejected",
  EXCEPTION_REVIEW: "exception_review",
  REEVALUATION_REQUIRED: "reevaluation_required",
});

const CLOSED_MANUAL_STATES = new Set(["approved", "rejected", "exception_review"]);

export function resolveCurrentKycState({ applicationState = "not_started", evidenceValid = false, latestDecision = null, manualDecision = null } = {}) {
  if (manualDecision && CLOSED_MANUAL_STATES.has(manualDecision.decision)) {
    return manualDecision.decision === "approved" && evidenceValid ? KYC_LIFECYCLE.VERIFIED : manualDecision.decision === "rejected" ? KYC_LIFECYCLE.REJECTED : KYC_LIFECYCLE.EXCEPTION_REVIEW;
  }
  if (latestDecision?.decision === "approved" && !evidenceValid) return KYC_LIFECYCLE.REEVALUATION_REQUIRED;
  if (latestDecision?.decision === "approved" && evidenceValid) return KYC_LIFECYCLE.VERIFIED;
  if (["submitted", "pending", "in_progress"].includes(applicationState)) return KYC_LIFECYCLE.PENDING_REVIEW;
  return applicationState || KYC_LIFECYCLE.NOT_STARTED;
}

export function evaluateKycFeatureAccess({ selectedBusinessId, recordBusinessId, currentState, entitlementActive, requiresKyc = true } = {}) {
  if (!selectedBusinessId || selectedBusinessId !== recordBusinessId) return { allowed: false, code: "BUSINESS_SCOPE_REQUIRED" };
  if (!entitlementActive) return { allowed: false, code: "ENTITLEMENT_REQUIRED" };
  if (!requiresKyc) return { allowed: true, code: null };
  if (currentState !== KYC_LIFECYCLE.VERIFIED) return { allowed: false, code: "KYC_VERIFICATION_REQUIRED" };
  return { allowed: true, code: null };
}

export function acceptAutomatedDecision({ currentState, outcome, mandatoryChecksPass = false } = {}) {
  if (currentState === KYC_LIFECYCLE.REJECTED || currentState === KYC_LIFECYCLE.EXCEPTION_REVIEW) return { accepted: false, status: currentState };
  if (outcome !== "verified" || !mandatoryChecksPass) return { accepted: false, status: KYC_LIFECYCLE.PENDING_REVIEW };
  return { accepted: true, status: KYC_LIFECYCLE.VERIFIED };
}
