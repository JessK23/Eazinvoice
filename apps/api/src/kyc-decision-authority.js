const DECISIONS = new Set(["approved", "rejected", "revoked"]);
const METHODS = new Set(["manual_review", "online_provider"]);

function required(value, label) {
  const text = String(value ?? "").trim();
  if (!text) throw new Error(`${label} is required`);
  return text;
}

function principalFor(principal = {}) {
  const userId = required(principal.userId, "reviewer user id");
  const permissions = new Set(Array.isArray(principal.permissions) ? principal.permissions : []);
  const actorType = String(principal.actorType || "HUMAN").trim().toUpperCase();
  if (actorType === "HUMAN" && !permissions.has("kyc-review")) throw new Error("KYC review authority required");
  if (actorType === "AUTOMATED_SERVICE" && principal.trustedService !== true) throw new Error("Trusted KYC service authority required");
  if (!["HUMAN", "AUTOMATED_SERVICE"].includes(actorType)) throw new Error("Unsupported KYC authority principal");
  return { userId, actorType, permissions };
}

export function createKycDecisionAuthority({ repository, now = () => new Date().toISOString(), idFactory = () => `kyc-decision-${Date.now()}` } = {}) {
  if (!repository || typeof repository.commitDecision !== "function") throw new Error("KYC decision repository is required");

  return Object.freeze({
    async submit(principal, input = {}) {
      const reviewer = principalFor(principal);
      const businessId = required(input.businessId, "business id");
      const caseId = input.caseId
        ? required(input.caseId, "verification case id")
        : (typeof repository.resolveCase === "function" ? await repository.resolveCase({ businessId, subjectUserId }) : null);
      if (!caseId) throw new Error("Trusted verification case is required");
      const subjectUserId = required(input.subjectUserId, "subject user id");
      const decision = required(input.decision, "decision").toLowerCase();
      const method = required(input.verificationMethod, "verification method").toLowerCase();
      if (!DECISIONS.has(decision)) throw new Error("Unsupported KYC decision");
      if (!METHODS.has(method)) throw new Error("Unsupported KYC verification method");
      if (reviewer.actorType === "HUMAN" && reviewer.userId === subjectUserId) throw new Error("A user cannot approve their own verification");
      if (method === "online_provider") {
        if (reviewer.actorType !== "AUTOMATED_SERVICE") throw new Error("Provider verification requires a trusted service principal");
        required(input.evidenceReference, "provider evidence reference");
        required(input.consentReference, "consent reference");
      }
      if (method === "manual_review" && reviewer.actorType === "AUTOMATED_SERVICE") throw new Error("Manual review requires an authorized reviewer");
      const record = Object.freeze({
        decisionId: required(input.decisionId || idFactory(), "decision id"),
        businessId,
        caseId,
        subjectUserId,
        decision,
        verificationMethod: method,
        trustedSource: method === "online_provider" ? "online_provider" : "manual_reviewer",
        reviewerUserId: reviewer.actorType === "HUMAN" ? reviewer.userId : null,
        providerIdentity: reviewer.actorType === "AUTOMATED_SERVICE" ? reviewer.userId : null,
        evidenceReference: input.evidenceReference ? String(input.evidenceReference) : null,
        consentReference: input.consentReference ? String(input.consentReference) : null,
        reason: required(input.reason, "decision reason"),
        decidedAt: now(),
        supersedesDecisionId: input.supersedesDecisionId ? String(input.supersedesDecisionId) : null,
      });
      return repository.commitDecision(record);
    },
  });
}
