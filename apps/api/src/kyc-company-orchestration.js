import { decideKyc, createKycAuditEvent } from "./kyc-automation-foundation.js";

const ORDER = ["pan", "gstin", "mca", "udyam", "final"];
const OUTCOMES = new Set(["verified", "pending", "rejected", "unavailable", "mismatch", "consent_withdrawn", "expired"]);

const APPLICABILITY = Object.freeze({
  individual: { pan: true, gstin: false, mca: false, udyam: false },
  freelancer: { pan: true, gstin: false, mca: false, udyam: false },
  consultant: { pan: true, gstin: false, mca: false, udyam: false },
  proprietor: { pan: true, gstin: true, mca: false, udyam: true },
  company: { pan: true, gstin: true, mca: true, udyam: true },
  private_limited_company: { pan: true, gstin: true, mca: true, udyam: true },
  llp: { pan: true, gstin: true, mca: true, udyam: true },
});

function required(value, name) { const result = String(value ?? "").trim(); if (!result) throw new Error(`${name} is required`); return result; }

export function getCompanyKycPlan(entityType) {
  const type = String(entityType ?? "").trim().toLowerCase();
  const rules = APPLICABILITY[type];
  if (!rules) throw new Error(`Unsupported entity type: ${type || "missing"}`);
  return ORDER.map((id) => ({ id, applicable: id === "final" ? true : Boolean(rules[id]) }));
}

export function createCompanyKycOrchestrator({ authorize, persistence, provider, featureEnabled = false, now = () => new Date().toISOString() } = {}) {
  if (typeof authorize !== "function") throw new Error("KYC orchestration requires server authorization");
  if (!persistence) throw new Error("KYC orchestration requires persistence");
  if (!provider || typeof provider.verify !== "function") throw new Error("KYC orchestration requires a provider adapter");
  return Object.freeze({
    featureEnabled,
    async plan({ actorUserId, businessId, entityType }) {
      if (!featureEnabled) throw new Error("Automated Company KYC is disabled");
      const context = await authorize({ actorUserId, requestedBusinessId: required(businessId, "businessId") });
      return { context, steps: getCompanyKycPlan(entityType) };
    },
    async startStep({ actorUserId, businessId, caseId, entityType, stepId, consentId, providerName = "mock" }) {
      if (!featureEnabled) throw new Error("Automated Company KYC is disabled");
      const context = await authorize({ actorUserId, requestedBusinessId: required(businessId, "businessId") });
      const plan = getCompanyKycPlan(entityType);
      const step = plan.find((entry) => entry.id === stepId);
      if (!step) throw new Error("Unknown KYC step");
      if (stepId === "final") throw new Error("Final assessment is not a provider step");
      if (!step.applicable) return { stepId, status: "not_applicable", context };
      const current = await persistence.getCase(context, required(caseId, "caseId"));
      const recorded = typeof persistence.getStepProgress === "function" ? await persistence.getStepProgress(context, caseId) : current?.checks || [];
      const preceding = plan.filter((entry) => entry.id !== "final" && entry.applicable && ORDER.indexOf(entry.id) < ORDER.indexOf(stepId));
      for (const prior of preceding) {
        if (!recorded.some((check) => (check.evidence_type === prior.id || check.check_type === prior.id || check.checkType === prior.id) && check.outcome === "verified")) {
          throw new Error(`Required KYC step incomplete: ${prior.id.toUpperCase()}`);
        }
      }
      if (!consentId) throw new Error("Consent is required before provider verification");
      const result = await provider.verify({ checkType: stepId, provider: providerName });
      if (!OUTCOMES.has(result.outcome)) throw new Error("Unsupported provider outcome");
      const eventId = `${caseId}-${stepId}-event`;
      const eventInput = { id: eventId, provider: result.provider || providerName, externalEventId: eventId, caseId, purpose: "company-kyc-verification", eventHash: eventId, outcome: result.outcome, sequence: ORDER.indexOf(stepId) + 1 };
      if (typeof persistence.processProviderEvent === "function") await persistence.processProviderEvent(context, eventInput);
      else if (typeof persistence.recordProviderEvent === "function") await persistence.recordProviderEvent(context, eventInput);
      if (result.outcome === "verified" && typeof persistence.recordEvidence === "function") await persistence.recordEvidence(context, { id: `${caseId}-${stepId}-evidence`, caseId, provider: result.provider || providerName, evidenceType: stepId, evidenceHash: eventId });
      return { stepId, outcome: result.outcome, provider: result.provider || providerName, context, audit: createKycAuditEvent({ caseId, userId: context.userId, businessId: context.businessId, action: `kyc.${stepId}.verified`, outcome: result.outcome, metadata: { mock: true, checkedAt: now() } }) };
    },
    async finalAssessment({ actorUserId, businessId, caseId, requiredChecks, consents, checks }) {
      if (!featureEnabled) throw new Error("Automated Company KYC is disabled");
      const context = await authorize({ actorUserId, requestedBusinessId: required(businessId, "businessId") });
      const result = decideKyc({ kycCase: { checks: checks || [] }, requiredChecks: requiredChecks || [], consents: consents || [], now: Date.parse(now()) });
      return { ...result, context, caseId: required(caseId, "caseId") };
    },
  });
}

export const COMPANY_KYC_STEP_ORDER = Object.freeze([...ORDER]);
