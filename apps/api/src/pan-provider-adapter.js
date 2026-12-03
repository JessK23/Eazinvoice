import { createOnlineKycProviderAdapter, createOnlineKycRequest, normalizeOnlineKycError } from "./online-kyc-provider-contract.js";

const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

function required(value, label) {
  const result = String(value ?? "").trim();
  if (!result) throw new Error(`${label} is required`);
  return result;
}

export function validatePanProviderConfig(config = {}) {
  const enabled = config.enabled === true;
  if (!enabled) return Object.freeze({ enabled: false, providerName: String(config.providerName || "pan").trim() || "pan" });
  if (!String(config.providerName || "").trim()) throw new Error("PAN provider name is required");
  if (!String(config.endpoint || "").trim()) throw new Error("PAN provider endpoint is required");
  if (!String(config.credentialRef || "").trim()) throw new Error("PAN provider credential reference is required");
  if (!Number.isFinite(Number(config.timeoutMs)) || Number(config.timeoutMs) <= 0) throw new Error("PAN provider timeout is required");
  return Object.freeze({ enabled: true, providerName: String(config.providerName).trim(), endpoint: String(config.endpoint).trim(), credentialRef: String(config.credentialRef).trim(), timeoutMs: Number(config.timeoutMs) });
}

export function createPanProviderAdapter({ config = {}, transport = null, environment = process.env.NODE_ENV || "development" } = {}) {
  const normalizedConfig = validatePanProviderConfig(config);
  if (normalizedConfig.enabled && typeof transport !== "function") throw new Error("Enabled PAN provider requires an injected transport");
  const adapter = normalizedConfig.enabled
    ? createOnlineKycProviderAdapter({
      name: normalizedConfig.providerName,
      supportedChecks: ["pan"],
      verify: async (request) => transport({
        endpoint: normalizedConfig.endpoint,
        credentialRef: normalizedConfig.credentialRef,
        timeoutMs: normalizedConfig.timeoutMs,
        request,
      }),
    })
    : null;
  return Object.freeze({
    name: normalizedConfig.providerName,
    enabled: normalizedConfig.enabled,
    async verify(input = {}) {
      if (!normalizedConfig.enabled || environment === "production") {
        return { contractVersion: "1.0", provider: normalizedConfig.providerName, outcome: "unavailable", caseId: input.caseId, businessId: input.businessId, checkType: "pan", providerReference: null, evidenceReference: null, evidenceHash: null, consentReference: input.consentId || null, error: normalizeOnlineKycError({ code: "PAN_PROVIDER_DISABLED", message: "PAN provider is disabled", retryable: false }, normalizedConfig.providerName) };
      }
      const pan = String(input.input?.pan || "").trim().toUpperCase();
      if (!PAN_PATTERN.test(pan)) throw new Error("A structurally valid PAN is required");
      const request = createOnlineKycRequest({ ...input, checkType: "pan", input: { ...input.input, pan } });
      if (!request.consentId || !request.businessId) throw new Error("Authorized consent and company scope are required");
      return adapter.verify(request);
    },
  });
}
