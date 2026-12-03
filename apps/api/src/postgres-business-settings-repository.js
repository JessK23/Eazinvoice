export function createPostgresBusinessSettingsRepository({ query } = {}) {
  if (typeof query !== "function") throw new Error("Business settings repository requires a query function.");
  return {
    async getByBusinessId(businessId, ownerUserId = "") {
      const canonicalBusinessId = String(businessId || "").trim();
      if (!canonicalBusinessId) throw new Error("Business ID is required.");
      const result = await query(
        `select id, owner_user_id, company_id, smtp_configured, payment_gateway_configured,
                payment_link_enabled, compliance_status, record
           from public.eazinvoice_business_settings
          where business_id = $1
            and ($2::text = '' or owner_user_id = $2)
          order by updated_at desc, id asc
          limit 1`,
        [canonicalBusinessId, String(ownerUserId || "").trim()],
      );
      return result.rows[0] || null;
    },
    async updateByBusinessId(businessId, ownerUserId, patch = {}) {
      const canonicalBusinessId = String(businessId || "").trim();
      if (!canonicalBusinessId) throw new Error("Business ID is required.");
      const result = await query(
        `insert into public.eazinvoice_business_settings
          (id, owner_user_id, company_id, business_id, record, updated_at)
         values ('settings_' || $1, $2, $1, $1, $3::jsonb, now())
         on conflict (id) do update set
           owner_user_id = excluded.owner_user_id,
           record = public.eazinvoice_business_settings.record || excluded.record,
           updated_at = now()
         returning id, owner_user_id, company_id, business_id, record`,
        [canonicalBusinessId, String(ownerUserId || "").trim(), JSON.stringify(patch)],
      );
      return result.rows[0] || null;
    },
  };
}
