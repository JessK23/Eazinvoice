import fs from "node:fs";
import { Pool } from "pg";

function loadEnv(file = ".env") {
  const result = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) result[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
  return result;
}

const env = loadEnv();
if (!env.DATABASE_URL) {
  console.log(JSON.stringify({ status: "BLOCKED", reason: "DATABASE_URL is not configured in .env" }));
  process.exit(0);
}
const url = new URL(env.DATABASE_URL);
const metadata = { host: url.hostname, port: url.port || "5432", database: url.pathname.slice(1), user: url.username, storage: env.EAZINVOICE_STORAGE || null, nodeEnv: env.NODE_ENV || null, environment: env.EAZINVOICE_ENV || null, supabaseConfigured: Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY) };
const pool = new Pool({ connectionString: env.DATABASE_URL, ssl: /render|supabase/i.test(url.hostname) ? { rejectUnauthorized: false } : false, max: 1 });
try {
  const result = await pool.query({
    text: `select
      (select count(*)::int from public.eazinvoice_users) as user_count,
      (select count(*)::int from public.eazinvoice_businesses) as business_count,
      (select count(*)::int from public.eazinvoice_team_members) as membership_count,
      (select count(*)::int from public.eazinvoice_users where lower(trim(email)) = lower(trim($1))) as matching_user_count,
      (select count(*)::int from public.eazinvoice_businesses b join public.eazinvoice_team_members tm on tm.business_id=b.id join public.eazinvoice_users u on u.id=tm.accepted_user_id where lower(trim(u.email)) = lower(trim($1))) as matching_membership_count`,
    values: ["info@eazinvoice.com"],
  });
  const account = await pool.query({ text: `select left(id::text, 8) || '…' as redacted_user_id, account_status, email_verified, is_admin, lower(trim(email)) = lower(trim($1)) as normalized_email_match from public.eazinvoice_users where lower(trim(email)) = lower(trim($1))`, values: ["info@eazinvoice.com"] });
  const memberships = await pool.query({ text: `select left(tm.business_id::text, 8) || '…' as redacted_business_id, tm.role, tm.status as membership_status, b.status as business_status from public.eazinvoice_team_members tm join public.eazinvoice_businesses b on b.id=tm.business_id join public.eazinvoice_users u on u.id=tm.accepted_user_id where lower(trim(u.email)) = lower(trim($1))`, values: ["info@eazinvoice.com"] });
  const ownership = await pool.query({ text: `select count(*)::int as owned_business_count from public.eazinvoice_businesses b join public.eazinvoice_users u on u.id = b.owner_user_id where lower(trim(u.email)) = lower(trim($1))`, values: ["info@eazinvoice.com"] }).catch(() => ({ rows: [{ owned_business_count: null }] }));
  console.log(JSON.stringify({ status: "PASS", metadata, counts: result.rows[0], account: account.rows, memberships: memberships.rows, ownership: ownership.rows }));
} catch (error) {
  console.log(JSON.stringify({ status: "BLOCKED", metadata, errorCode: error.code || null, errorCategory: String(error.message || error).split("\n")[0].slice(0, 160) }));
  process.exitCode = 1;
} finally { await pool.end(); }
