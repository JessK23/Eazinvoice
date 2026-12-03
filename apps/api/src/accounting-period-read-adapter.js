import { PERMISSIONS } from "./authorization-contract.js";

function required(value, label) {
  const normalized = String(value || "").trim();
  if (!normalized) throw new Error(`${label} is required.`);
  return normalized;
}

export function createAccountingPeriodReadAdapter({ authorizeCompany, capabilityBroker, transaction, capabilityTtlMs = 5 * 60 * 1000 } = {}) {
  if (typeof authorizeCompany !== "function") throw new Error("Accounting-period adapter requires the trusted authorization resolver.");
  if (!capabilityBroker || typeof capabilityBroker.issue !== "function") throw new Error("Accounting-period adapter requires the trusted capability broker.");
  if (typeof transaction !== "function") throw new Error("Accounting-period adapter requires a restricted transaction function.");

  return Object.freeze({
    async listPeriods({ sessionToken, businessId } = {}) {
      const selectedBusinessId = required(businessId, "An explicit businessId");
      const authorization = await authorizeCompany({
        sessionToken,
        businessId: selectedBusinessId,
        permission: PERMISSIONS.ACCOUNTING_READ,
      });
      if (!authorization
        || authorization.actorUserId === undefined
        || authorization.businessId !== selectedBusinessId
        || authorization.permission !== PERMISSIONS.ACCOUNTING_READ) {
        throw new Error("Access denied: accounting-period authorization denied.");
      }
      const role = authorization.authority === "company-owner" ? "owner" : authorization.role;
      const capability = await capabilityBroker.issue({
        actorUserId: authorization.actorUserId,
        businessId: authorization.businessId,
        role,
        expiresAt: new Date(Date.now() + capabilityTtlMs),
      });
      return transaction({
        businessId: selectedBusinessId,
        actorUserId: authorization.actorUserId,
        permission: PERMISSIONS.ACCOUNTING_READ,
        capability,
      }, async (client) => {
        const result = await client.query(
          `select id, business_id, owner_user_id, financial_year, period_type, period_key, start_date, end_date, status, notes
             from eazinvoice_accounting_periods
            where business_id = $1
            order by start_date, period_key`,
          [selectedBusinessId],
        );
        return result.rows.map((row) => ({
          id: row.id,
          businessId: row.business_id,
          ownerUserId: row.owner_user_id,
          financialYear: row.financial_year,
          periodType: row.period_type,
          periodKey: row.period_key,
          startDate: row.start_date,
          endDate: row.end_date,
          status: row.status,
          notes: row.notes || "",
        }));
      });
    },
  });
}
