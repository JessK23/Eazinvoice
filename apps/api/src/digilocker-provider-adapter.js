import { createOnlineKycRequest, normalizeOnlineKycError, normalizeOnlineKycResult } from "./online-kyc-provider-contract.js";

function required(value, label) { const result = String(value ?? "").trim(); if (!result) throw new Error(`${label} is required`); return result; }

export function validateDigiLockerProviderConfig(config = {}) {
  const enabled = config.enabled === true;
  if (!enabled) return Object.freeze({ enabled: false, providerName: String(config.providerName || "digilocker").trim() || "digilocker" });
  for (const [key, label] of [["providerName", "DigiLocker provider name"], ["clientIdRef", "DigiLocker client ID reference"], ["credentialRef", "DigiLocker credential reference"], ["redirectUri", "DigiLocker redirect URI"]]) if (!String(config[key] || "").trim()) throw new Error(`${label} is required`);
  return Object.freeze({ enabled: true, providerName: String(config.providerName).trim(), clientIdRef: String(config.clientIdRef).trim(), credentialRef: String(config.credentialRef).trim(), redirectUri: String(config.redirectUri).trim() });
}

export function createDigiLockerProviderAdapter({ config = {}, authorizationUrl = null, exchangeCode = null, environment = process.env.NODE_ENV || "development" } = {}) {
  const normalized = validateDigiLockerProviderConfig(config);
  if (normalized.enabled && typeof authorizationUrl !== "function") throw new Error("Enabled DigiLocker provider requires an injected authorization URL builder");
  if (normalized.enabled && typeof exchangeCode !== "function") throw new Error("Enabled DigiLocker provider requires an injected callback exchange");
  return Object.freeze({ name: normalized.providerName, enabled: normalized.enabled,
    async beginAuthorization(input = {}) {
      if (!normalized.enabled || environment === "production") return { status: "unavailable", error: normalizeOnlineKycError({ code: "DIGILOCKER_PROVIDER_DISABLED", message: "DigiLocker provider is disabled", retryable: false }, normalized.providerName) };
      const request = createOnlineKycRequest({ ...input, checkType: "digilocker" });
      const state = required(input.state, "Authorization state");
      return { status: "redirect", state, authorizationUrl: await authorizationUrl({ clientIdRef: normalized.clientIdRef, redirectUri: normalized.redirectUri, state, request }) };
    },
    async completeAuthorization(input = {}) {
      if (!normalized.enabled || environment === "production") return { status: "unavailable", error: normalizeOnlineKycError({ code: "DIGILOCKER_PROVIDER_DISABLED", message: "DigiLocker provider is disabled", retryable: false }, normalized.providerName) };
      const request = createOnlineKycRequest({ ...input, checkType: "digilocker" });
      if (required(input.state, "Callback state") !== required(input.expectedState, "Expected authorization state")) throw new Error("DigiLocker callback state mismatch");
      const code = required(input.code, "Authorization code");
      const result = await exchangeCode({ code, state: input.state, redirectUri: normalized.redirectUri, credentialRef: normalized.credentialRef, request });
      return normalizeOnlineKycResult({ ...result, provider: normalized.providerName, checkType: "digilocker", caseId: request.caseId, businessId: request.businessId }, { provider: normalized.providerName, request });
    },
  });
}
