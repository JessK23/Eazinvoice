const PREFIX = "kyc4b_";

export async function provisionKyc4bCoreFixture({ query, runId = "fixture" } = {}) {
  if (typeof query !== "function") throw new Error("Core fixture requires setup query");
  if (!/^[-a-z0-9_]+$/i.test(runId)) throw new Error("Invalid fixture run ID");
  const columns = async (table) => new Set((await query("select column_name from information_schema.columns where table_schema='public' and table_name=$1", [table])).rows.map((row) => row.column_name));
  const insert = async (table, values) => {
    const available = await columns(table);
    const entries = Object.entries(values).filter(([key]) => available.has(key));
    if (!entries.length) throw new Error(`No compatible columns for ${table}`);
    const names = entries.map(([key]) => key); const params = entries.map(([, value]) => value);
    await query(`insert into ${table} (${names.join(",")}) values (${params.map((_, index) => `$${index + 1}`).join(",")})`, params);
  };
  const userId = `${PREFIX}${runId}_user`; const businessId = `${PREFIX}${runId}_business`; const otherBusinessId = `${PREFIX}${runId}_other`; const membershipId = `${PREFIX}${runId}_membership`; const subscriptionId = `${PREFIX}${runId}_subscription`;
  await insert("eazinvoice_users", { id: userId, email: `${userId}@example.test`, name: "KYC 4B Fixture", subscriber_type: "company", account_status: "active", email_verified: true, record: JSON.stringify({ source: "kyc-4b", runId }) });
  await insert("eazinvoice_businesses", { id: businessId, owner_user_id: userId, legacy_owner_user_id: userId, name: `${PREFIX}${runId} Company A`, legal_name: `${PREFIX}${runId} Company A`, status: "active", record: JSON.stringify({ source: "kyc-4b", runId }) });
  await insert("eazinvoice_businesses", { id: otherBusinessId, owner_user_id: userId, legacy_owner_user_id: userId, name: `${PREFIX}${runId} Company B`, legal_name: `${PREFIX}${runId} Company B`, status: "active", record: JSON.stringify({ source: "kyc-4b", runId }) });
  await insert("eazinvoice_team_members", { id: membershipId, owner_user_id: userId, company_id: businessId, email: `${userId}@example.test`, name: "KYC 4B Fixture", role: "owner", status: "active", accepted_user_id: userId, record: JSON.stringify({ source: "kyc-4b", runId }) });
  await insert("eazinvoice_subscriptions", { id: subscriptionId, user_id: userId, business_id: businessId, plan: "standard", status: "active", amount: 0, monthly_amount: 0, annual_amount: 0, billing_cycle: "yearly", record: JSON.stringify({ source: "kyc-4b", runId }) });
  return { userId, businessId, otherBusinessId, membershipId, subscriptionId, runId, async cleanup() { for (const [table, column] of [["eazinvoice_subscriptions", "id"], ["eazinvoice_team_members", "id"], ["eazinvoice_businesses", "id"], ["eazinvoice_users", "id"]]) await query(`delete from ${table} where ${column} like $1`, [`${PREFIX}${runId}_%`]); } };
}
