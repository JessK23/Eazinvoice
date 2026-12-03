function env(name) { return process.env[name] || ""; }
const rawUrl = env("SUPABASE_URL") || env("SUPABASE_PROJECT_URL");
const key = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
const output = { configuredUrl: Boolean(rawUrl), keyPresent: Boolean(key) };
if (!rawUrl) throw new Error("Supabase URL is not configured");
const url = new URL(rawUrl);
output.host = url.host;
output.endpoint = `${url.origin}/auth/v1/settings`;
try {
  const response = await fetch(output.endpoint, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  const text = await response.text();
  let body = null;
  try { body = JSON.parse(text); } catch {}
  output.httpStatus = response.status;
  output.ok = response.ok;
  output.bodyKeys = body && typeof body === "object" ? Object.keys(body) : [];
  output.providerError = body?.msg || body?.message || body?.error || body?.error_description || null;
  if (body?.external && typeof body.external === "object") {
    output.externalProviders = Object.fromEntries(Object.entries(body.external).map(([name, value]) => [name, typeof value === "object" && value !== null ? { configured: Object.keys(value).length > 0, keys: Object.keys(value) } : Boolean(value)]));
  }
} catch (error) {
  output.networkError = String(error?.cause?.code || error?.code || error?.message || error);
}
console.log(JSON.stringify(output));
