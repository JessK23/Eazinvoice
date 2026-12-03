import { createOnlineKycProviderAdapter, createOnlineKycRequest, normalizeOnlineKycError } from "./online-kyc-provider-contract.js";

function required(value, label) { const result = String(value ?? "").trim(); if (!result) throw new Error(`${label} is required`); return result; }

export function validateUdyamProviderConfig(config = {}) {
  const enabled = config.enabled === true;
  if (!enabled) return Object.freeze({ enabled: false, providerName: String(config.providerName || "udyam").trim() || "udyam" });
  if (!String(config.providerName || "").trim()) throw new Error("Udyam provider name is required");
  if (!String(config.endpoint || "").trim()) throw new Error("Udyam provider endpoint is required");
  if (!String(config.credentialRef || "").trim()) throw new Error("Udyam provider credential reference is required");
  if (!Number.isFinite(Number(config.timeoutMs)) || Number(config.timeoutMs) <= 0) throw new Error("Udyam provider timeout is required");
  return Object.freeze({ enabled: true, providerName: String(config.providerName).trim(), endpoint: String(config.endpoint).trim(), credentialRef: String(config.credentialRef).trim(), timeoutMs: Number(config.timeoutMs) });
}

export function createUdyamProviderAdapter({ config = {}, transport = null, environment = process.env.NODE_ENV || "development" } = {}) {
  const normalizedConfig = validateUdyamProviderConfig(config);
  if (normalizedConfig.enabled && typeof transport !== "function") throw new Error("Enabled Udyam provider requires an injected transport");
  const adapter = normalizedConfig.enabled ? createOnlineKycProviderAdapter({ name: normalizedConfig.providerName, supportedChecks: ["udyam"], verify: async (request) => transport({ endpoint: normalizedConfig.endpoint, credentialRef: normalizedConfig.credentialRef, timeoutMs: normalizedConfig.timeoutMs, request }) }) : null;
  return Object.freeze({ name: normalizedConfig.providerName, enabled: normalizedConfig.enabled, async verify(input = {}) {
    if (!normalizedConfig.enabled || environment === "production") return { contractVersion: "1.0", provider: normalizedConfig.providerName, outcome: "unavailable", caseId: input.caseId, businessId: input.businessId, checkType: "udyam", providerReference: null, evidenceReference: null, evidenceHash: null, consentReference: input.consentId || null, error: normalizeOnlineKycError({ code: "UDYAM_PROVIDER_DISABLED", message: "Udyam provider is disabled", retryable: false }, normalizedConfig.providerName) };
    const udyam = String(input.input?.udyam || input.input?.udyamNumber || "").trim().toUpperCase();
    if (!/^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/.test(udyam)) throw new Error("A structurally valid Udyam Registration Number is required");
    const request = createOnlineKycRequest({ ...input, checkType: "udyam", input: { ...input.input, udyam } });
    required(request.consentId, "Authorized consent"); required(request.businessId, "Company scope");
    return adapter.verify(request);
  } });
}
