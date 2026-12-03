import { withPostgresClient } from "./postgres.js";

function normalizeId(value, label) {
  const id = String(value || "").trim();
  if (!id) throw new Error(`${label} is required.`);
  return id;
}

export function createPostgresIdentityRepository({ query, begin, commit, rollback, setBusinessContext } = {}) {
  if (typeof query !== "function") throw new Error("Identity repository requires a query function.");
  return {
    async findUserById(userId) {
      const result = await query(
        `select id, email, canonical_email, name, phone, subscriber_type, account_status,
                email_verified, mobile_verified, is_admin, record
           from public.eazinvoice_users where id = $1`,
        [normalizeId(userId, "User ID")],
      );
      return result.rows[0] || null;
    },
    async findUserByEmail(email) {
      const normalized = String(email || "").trim().toLowerCase();
      if (!normalized) return null;
      const result = await query(
        `select id, email, canonical_email, name, phone, subscriber_type, account_status,
                email_verified, mobile_verified, is_admin, record
           from public.eazinvoice_users
          where lower(trim(coalesce(canonical_email, email))) = $1
          order by id
          limit 2`,
        [normalized],
      );
      if (result.rows.length > 1) {
        const error = new Error("Multiple accounts match this email. Use the account's verified sign-in identity.");
        error.code = "AMBIGUOUS_IDENTITY";
        error.statusCode = 409;
        throw error;
      }
      return result.rows[0] || null;
    },
    async listAuthorizedBusinesses(userId) {
      const result = await query(
        `select b.id, b.name, b.legal_name, b.status, b.record,
                tm.role, tm.status as membership_status, tm.business_id
           from public.eazinvoice_team_members tm
           join public.eazinvoice_businesses b on b.id = tm.business_id
          where tm.accepted_user_id = $1
            and tm.status = 'active'
            and b.status = 'active'
          order by b.created_at, b.id`,
        [normalizeId(userId, "User ID")],
      );
      return result.rows;
    },
    async resolveAuthorizedBusiness(userId, businessId) {
      const result = await query(
        `select b.id, b.name, b.legal_name, b.status, b.record,
                tm.role, tm.status as membership_status, tm.business_id
           from public.eazinvoice_team_members tm
           join public.eazinvoice_businesses b on b.id = tm.business_id
          where tm.accepted_user_id = $1
            and tm.business_id = $2
            and tm.status = 'active'
            and b.status = 'active'`,
        [normalizeId(userId, "User ID"), normalizeId(businessId, "Business ID")],
      );
      return result.rows[0] || null;
    },
    async findCompanyForUser(userId, businessId) {
      const result = await query(
        `select b.id, b.name, b.legal_name, b.status, b.owner_user_id,
                tm.role, tm.status as membership_status, tm.business_id,
                tm.accepted_user_id
           from public.eazinvoice_businesses b
           left join public.eazinvoice_team_members tm
             on tm.business_id = b.id and tm.accepted_user_id = $1
          where b.id = $2
            and b.status = 'active'
            and (b.owner_user_id = $1 or tm.status = 'active')`,
        [normalizeId(userId, "User ID"), normalizeId(businessId, "Business ID")],
      );
      return result.rows[0] || null;
    },
    async findCompanyById(businessId) {
      const result = await query(
        `select id, name, legal_name, status, owner_user_id
           from public.eazinvoice_businesses
          where id = $1
          limit 1`,
        [normalizeId(businessId, "Business ID")],
      );
      return result.rows[0] || null;
    },
    async withAuthorizedBusiness(userId, businessId, callback) {
      if (typeof begin !== "function" || typeof commit !== "function" || typeof rollback !== "function" || typeof setBusinessContext !== "function") {
        throw new Error("Authorized business transaction requires transaction controls.");
      }
      await begin();
      try {
        const business = await this.resolveAuthorizedBusiness(userId, businessId);
        if (!business) throw new Error("Authorized company context is required.");
        await setBusinessContext(business.id);
        const result = await callback(business);
        await commit();
        return result;
      } catch (error) {
        await rollback();
        throw error;
      }
    },
  };
}

export async function listAuthorizedBusinessesFromPostgres(userId) {
  return withPostgresClient((client) => createPostgresIdentityRepository({ query: client.query.bind(client) }).listAuthorizedBusinesses(userId));
}
