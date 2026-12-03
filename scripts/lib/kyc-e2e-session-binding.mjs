export function createKycE2eSessionProvisioner({ request, secret, baseUrl = "" } = {}) {
  if (typeof request !== "function") throw new Error("KYC E2E session binding requires an HTTP request function");
  if (!String(secret || "").trim() || String(secret).length < 16) throw new Error("KYC E2E session binding requires a strong test secret");
  return async function provision(input = {}) {
    const response = await request(`${baseUrl}/__e2e__/session`, { method: "POST", headers: { "content-type": "application/json", "x-eazinvoice-e2e-secret": secret }, body: JSON.stringify(input) });
    if (response?.status !== 201) throw new Error(`Guarded E2E session provisioning failed with HTTP ${response?.status}`);
    const payload = response.payload ?? response.body;
    if (!payload?.token || !payload?.fixtures?.alpha?.businessId) throw new Error("Guarded E2E session response lacks authenticated fixture identity");
    return { token: payload.token, request: async (path, options = {}) => request(`${baseUrl}${path}`, { ...options, headers: { ...(options.headers || {}), authorization: `Bearer ${payload.token}` } }), fixtures: payload.fixtures, cleanup: async () => {} };
  };
}
