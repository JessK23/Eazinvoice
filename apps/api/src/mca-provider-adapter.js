import { createOnlineKycProviderAdapter, createOnlineKycRequest, normalizeOnlineKycError } from "./online-kyc-provider-contract.js";

function required(value, label) {
  const result = String(value ?? "").trim();
  if (!result) throw new Error(`${label} is required`);
  return result;
}

export function validateMcaProviderConfig(config = {}) {
  const enabled = config.enabled === true;
  if (!enabled) return Object.freeze({ enabled: false, providerName: String(config.providerName || "mca").trim() || "mca" });
  if (!String(config.providerName || "").trim()) throw new Error("MCA provider name is required");
  if (!String(config.endpoint || "").trim()) throw new Error("MCA provider endpoint is required");
  if (!String(config.credentialRef || "").trim()) throw new Error("MCA provider credential reference is required");
  if (!Number.isFinite(Number(config.timeoutMs)) || Number(config.timeoutMs) <= 0) throw new Error("MCA provider timeout is required");
  return Object.freeze({ enabled: true, providerName: String(config.providerName).trim(), endpoint: String(config.endpoint).trim(), credentialRef: String(config.credentialRef).trim(), timeoutMs: Number(config.timeoutMs) });
}

export function createMcaProviderAdapter({ config = {}, transport = null, environment = process.env.NODE_ENV || "development" } = {}) {
  const normalizedConfig = validateMcaProviderConfig(config);
  if (normalizedConfig.enabled && typeof transport !== "function") throw new Error("Enabled MCA provider requires an injected transport");
  const adapter = normalizedConfig.enabled ? createOnlineKycProviderAdapter({
    name: normalizedConfig.providerName,
    supportedChecks: ["mca"],
    verify: async (request) => transport({ endpoint: normalizedConfig.endpoint, credentialRef: normalizedConfig.credentialRef, timeoutMs: normalizedConfig.timeoutMs, request }),
  }) : null;
  return Object.freeze({ name: normalizedConfig.providerName, enabled: normalizedConfig.enabled, async verify(input = {}) {
    if (!normalizedConfig.enabled || environment === "production") return { contractVersion: "1.0", provider: normalizedConfig.providerName, outcome: "unavailable", caseId: input.caseId, businessId: input.businessId, checkType: "mca", providerReference: null, evidenceReference: null, evidenceHash: null, consentReference: input.consentId || null, error: normalizeOnlineKycError({ code: "MCA_PROVIDER_DISABLED", message: "MCA provider is disabled", retryable: false }, normalizedConfig.providerName) };
    const identifier = String(input.input?.cin || input.input?.llpin || "").trim().toUpperCase();
    const identifierType = input.input?.cin ? "cin" : input.input?.llpin ? "llpin" : "";
    const valid = identifierType === "cin" ? /^[A-Z][0-9A-Z]{20}$/.test(identifier) : identifierType === "llpin" ? /^[A-Z0-9]{7}$/.test(identifier) : false;
    if (!valid) throw new Error("A structurally valid CIN or LLPIN is required");
    const request = createOnlineKycRequest({ ...input, checkType: "mca", input: { ...input.input, [identifierType]: identifier, identifierType } });
    required(request.consentId, "Authorized consent");
    required(request.businessId, "Company scope");
    return adapter.verify(request);
  } });
}
