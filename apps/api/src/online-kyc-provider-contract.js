const OUTCOMES = new Set(["verified", "mismatch", "not_found", "unavailable", "expired", "consent_required", "consent_withdrawn", "provider_error"]);
const CHECK_TYPES = new Set(["pan", "gstin", "mca", "udyam", "digilocker"]);

function text(value, label) {
  const result = String(value ?? "").trim();
  if (!result) throw new Error(`${label} is required`);
  return result;
}

export const ONLINE_KYC_PROVIDER_CONTRACT_VERSION = "1.0";
export const ONLINE_KYC_OUTCOMES = Object.freeze([...OUTCOMES]);
export const ONLINE_KYC_CHECK_TYPES = Object.freeze([...CHECK_TYPES]);

export function createOnlineKycRequest({ caseId, userId, businessId, checkType, consentId, input, idempotencyKey } = {}) {
  if (!CHECK_TYPES.has(String(checkType || "").trim().toLowerCase())) throw new Error("Unsupported KYC check type");
  return Object.freeze({
    contractVersion: ONLINE_KYC_PROVIDER_CONTRACT_VERSION,
    caseId: text(caseId, "caseId"),
    userId: text(userId, "userId"),
    businessId: text(businessId, "businessId"),
    checkType: String(checkType).trim().toLowerCase(),
    consentId: text(consentId, "consentId"),
    idempotencyKey: text(idempotencyKey, "idempotencyKey"),
    input: input && typeof input === "object" ? structuredClone(input) : {},
  });
}

export function normalizeOnlineKycResult(result = {}, { provider, request } = {}) {
  const normalizedOutcome = String(result.outcome || "").trim().toLowerCase();
  if (!OUTCOMES.has(normalizedOutcome)) throw new Error("Provider returned an unsupported KYC outcome");
  const providerName = text(result.provider || provider, "provider");
  const resultCaseId = text(result.caseId || request?.caseId, "caseId");
  const resultBusinessId = text(result.businessId || request?.businessId, "businessId");
  const resultCheckType = text(result.checkType || request?.checkType, "checkType");
  if (request && (resultCaseId !== request.caseId || resultBusinessId !== request.businessId || resultCheckType !== request.checkType)) {
    throw new Error("Provider result scope does not match the authorized KYC request");
  }
  return Object.freeze({
    contractVersion: ONLINE_KYC_PROVIDER_CONTRACT_VERSION,
    provider: providerName,
    outcome: normalizedOutcome,
    caseId: resultCaseId,
    businessId: resultBusinessId,
    checkType: resultCheckType,
    providerReference: String(result.providerReference || "").trim() || null,
    evidenceReference: String(result.evidenceReference || "").trim() || null,
    evidenceHash: String(result.evidenceHash || "").trim() || null,
    checkedAt: result.checkedAt || new Date().toISOString(),
    expiresAt: result.expiresAt || null,
    consentReference: String(result.consentReference || request?.consentId || "").trim() || null,
    rawPayload: undefined,
    error: result.error ? normalizeOnlineKycError(result.error, providerName) : null,
  });
}

export function normalizeOnlineKycError(error, provider = "unknown") {
  return Object.freeze({
    provider,
    code: String(error?.code || "PROVIDER_ERROR").trim().toUpperCase(),
    message: String(error?.message || "Online KYC provider error").trim(),
    retryable: error?.retryable === true,
  });
}

export function createOnlineKycProviderAdapter({ name, verify, supportedChecks = [] } = {}) {
  const providerName = text(name, "provider name");
  if (typeof verify !== "function") throw new Error("Provider adapter requires verify()");
  const checks = new Set(supportedChecks.map((value) => String(value).trim().toLowerCase()));
  if (![...checks].every((value) => CHECK_TYPES.has(value))) throw new Error("Provider adapter declares unsupported check type");
  return Object.freeze({
    name: providerName,
    supportedChecks: Object.freeze([...checks]),
    async verify(input) {
      const request = createOnlineKycRequest(input);
      if (!checks.has(request.checkType)) throw new Error(`Provider does not support ${request.checkType}`);
      try {
        return normalizeOnlineKycResult(await verify(request), { provider: providerName, request });
      } catch (error) {
        return normalizeOnlineKycResult({ outcome: "provider_error", error }, { provider: providerName, request });
      }
    },
  });
}
