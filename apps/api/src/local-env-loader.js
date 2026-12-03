import fs from "node:fs";
import path from "node:path";

// Only settings consumed by the API startup path may be imported from the
// repository-local environment file. In particular, DATABASE_URL belongs to
// legacy tooling and must never become ambient API configuration.
export const SECURE_API_ENV_ALLOWLIST = new Set([
  "ADMIN_ACCESS_KEY", "ADMIN_EMAIL", "ADMIN_EMAILS", "API_KEY_HASH_SECRET",
  "APP_BASE_URL", "PUBLIC_APP_URL", "PUBLIC_BASE_URL", "CORS_ALLOWED_ORIGINS",
  "EAZINVOICE_ENVIRONMENT", "EAZINVOICE_ENV", "EAZINVOICE_STORAGE", "EAZINVOICE_DATA_DIR",
  "EAZINVOICE_CORE_TABLE_SYNC", "EAZINVOICE_POSTGRES_DUAL_WRITE",
  "EAZINVOICE_REPORTS_SOURCE", "EAZINVOICE_ENTITLEMENTS_SOURCE",
  "EAZINVOICE_POSTGRES_SSL_REQUIRED", "EAZINVOICE_POSTGRES_SSL_MODE",
  "EAZINVOICE_POSTGRES_CA", "EAZINVOICE_POSTGRES_CERT", "EAZINVOICE_POSTGRES_KEY",
  "EAZINVOICE_STARTUP_READ_DATABASE_URL", "EAZINVOICE_TENANT_RUNTIME_DATABASE_URL",
  "EAZINVOICE_GLOBAL_STATE_DATABASE_URL", "EAZINVOICE_SESSION_DATABASE_URL",
  "EAZINVOICE_PROVISIONING_DATABASE_URL", "EAZINVOICE_PROVISIONING_DATABASE_NAME",
  "EAZINVOICE_E2E_BOOTSTRAP_DATABASE_URL", "EAZINVOICE_E2E_BOOTSTRAP_DATABASE_NAME",
  "EAZINVOICE_E2E_PG_BOOTSTRAP", "EAZINVOICE_E2E_PG_MARKER",
  "EAZINVOICE_E2E_AUTH", "EAZINVOICE_E2E_AUTH_SECRET",
  "NODE_ENV", "PORT", "UPLOADS_DIR", "EAZINVOICE_UPLOADS_DIR",
  "EMAIL_OTP_EXPIRES_SECONDS", "OTP_CHANNEL", "SMS_ENABLED", "SMS_OTP_ENABLED",
  "EMAIL_SMTP_HOST", "EMAIL_SMTP_PORT", "EMAIL_SMTP_USER", "EMAIL_SMTP_PASS",
  "EMAIL_SMTP_FROM", "EMAIL_SMTP_FROM_NAME", "EMAIL_SMTP_REPLY_TO", "EMAIL_SMTP_SECURE",
  "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM", "SMTP_FROM_NAME",
  "SMTP_REPLY_TO", "SMTP_SECURE", "SUPABASE_URL", "SUPABASE_PROJECT_URL",
  "SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI", "MOBILE_APP_URL",
  "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET",
  "RENDER_EXTERNAL_URL", "EAZINVOICE_PUBLIC_URL", "EAZINVOICE_MANDATORY_KYC_ENFORCEMENT",
  "RECURRING_SCHEDULER_ENABLED", "RECURRING_SCHEDULER_INTERVAL_HOURS",
  "RECURRING_SCHEDULER_MAX_PER_TEMPLATE", "RECURRING_SCHEDULER_STARTUP_DELAY_MS",
  "BUSINESS_NOTIFICATION_SCHEDULER_ENABLED", "BUSINESS_NOTIFICATION_SCHEDULER_INTERVAL_HOURS",
  "BUSINESS_NOTIFICATION_MAX_PER_WORKSPACE", "BUSINESS_NOTIFICATION_DIGEST_ENABLED",
  "BUSINESS_NOTIFICATION_APPROVAL_AGE_DAYS", "PROVIDER_RECOVERY_SCHEDULER_ENABLED",
  "PROVIDER_RECOVERY_INTERVAL_MS", "PROVIDER_RECOVERY_STARTUP_DELAY_MS"
]);

function parseLocalEnv(raw) {
  const values = new Map();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values.set(key, value);
  }
  return values;
}

export function loadSecureApiLocalEnv({ cwd = process.cwd(), env = process.env, fileNames = [".env", ".env.example"] } = {}) {
  const classification = String(env.EAZINVOICE_ENVIRONMENT || "").trim();
  if (!classification) return { loaded: false, path: null, keys: [], reason: "explicit environment classification required" };
  if (classification === "render-staging" || classification === "render-production") return { loaded: false, path: null, keys: [], reason: "repository-local environment loading disabled for Render" };
  if (!["local-development", "automated-test"].includes(classification)) throw new Error("Invalid explicit EazInvoice environment classification.");
  const envPath = fileNames.map((fileName) => path.join(cwd, fileName)).find((candidate) => fs.existsSync(candidate));
  if (!envPath) return { loaded: false, path: null, keys: [] };
  const loaded = [];
  for (const [key, value] of parseLocalEnv(fs.readFileSync(envPath, "utf8"))) {
    if (!SECURE_API_ENV_ALLOWLIST.has(key)) continue;
    if (env[key] === undefined || env[key] === "") {
      env[key] = value;
      loaded.push(key);
    }
  }
  return { loaded: true, path: envPath, keys: loaded };
}
