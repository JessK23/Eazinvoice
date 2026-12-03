import { createOnlineKycProviderAdapter, createOnlineKycRequest, normalizeOnlineKycError } from "./online-kyc-provider-contract.js";
import { validateGstin } from "./india-compliance-service.js";

function required(value, label) {
  const result = String(value ?? "").trim();
  if (!result) throw new Error(`${label} is required`);
  return result;
}

export function validateGstinProviderConfig(config = {}) {
  const enabled = config.enabled === true;
  if (!enabled) return Object.freeze({ enabled: false, providerName: String(config.providerName || "gstin").trim() || "gstin" });
  if (!String(config.providerName || "").trim()) throw new Error("GSTIN provider name is required");
  if (!String(config.endpoint || "").trim()) throw new Error("GSTIN provider endpoint is required");
  if (!String(config.credentialRef || "").trim()) throw new Error("GSTIN provider credential reference is required");
  if (!Number.isFinite(Number(config.timeoutMs)) || Number(config.timeoutMs) <= 0) throw new Error("GSTIN provider timeout is required");
  return Object.freeze({ enabled: true, providerName: String(config.providerName).trim(), endpoint: String(config.endpoint).trim(), credentialRef: String(config.credentialRef).trim(), timeoutMs: Number(config.timeoutMs) });
}

export function createGstinProviderAdapter({ config = {}, transport = null, environment = process.env.NODE_ENV || "development" } = {}) {
  const normalizedConfig = validateGstinProviderConfig(config);
  if (normalizedConfig.enabled && typeof transport !== "function") throw new Error("Enabled GSTIN provider requires an injected transport");
  const adapter = normalizedConfig.enabled ? createOnlineKycProviderAdapter({
    name: normalizedConfig.providerName,
    supportedChecks: ["gstin"],
    verify: async (request) => transport({ endpoint: normalizedConfig.endpoint, credentialRef: normalizedConfig.credentialRef, timeoutMs: normalizedConfig.timeoutMs, request }),
  }) : null;
  return Object.freeze({
    name: normalizedConfig.providerName,
    enabled: normalizedConfig.enabled,
    async verify(input = {}) {
      if (!normalizedConfig.enabled || environment === "production") return { contractVersion: "1.0", provider: normalizedConfig.providerName, outcome: "unavailable", caseId: input.caseId, businessId: input.businessId, checkType: "gstin", providerReference: null, evidenceReference: null, evidenceHash: null, consentReference: input.consentId || null, error: normalizeOnlineKycError({ code: "GSTIN_PROVIDER_DISABLED", message: "GSTIN provider is disabled", retryable: false }, normalizedConfig.providerName) };
      const gstin = String(input.input?.gstin || input.input?.gstNumber || "").trim().toUpperCase();
      const validation = validateGstin(gstin);
      if (!validation.structurallyValid) throw new Error("A structurally valid GSTIN is required");
      const request = createOnlineKycRequest({ ...input, checkType: "gstin", input: { ...input.input, gstin } });
      required(request.consentId, "Authorized consent");
      required(request.businessId, "Company scope");
      return adapter.verify(request);
    },
  });
}
