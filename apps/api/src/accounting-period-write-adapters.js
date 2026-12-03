import { PERMISSIONS } from "./authorization-contract.js";

function requireText(value, label) { const text = String(value ?? "").trim(); if (!text) throw new Error(`${label} is required.`); return text; }

export function createAccountingPeriodWriteAdapters({ authorizeCompany, versionedCapabilityRequester, transaction } = {}) {
  if (typeof authorizeCompany !== "function") throw new Error("Accounting-period write adapters require the trusted authorization resolver.");
  if (!versionedCapabilityRequester || typeof versionedCapabilityRequester.request !== "function") throw new Error("Accounting-period write adapters require the versioned capability requester.");
  if (typeof transaction !== "function") throw new Error("Accounting-period write adapters require a transaction function.");
  return Object.freeze({
    async create({ sessionToken, businessId, periodType, periodKey, financialYear, startDate, endDate, notes } = {}) {
      const selectedBusinessId = requireText(businessId, "Business ID");
      const authorization = await authorizeCompany({ sessionToken, businessId: selectedBusinessId, permission: PERMISSIONS.ACCOUNTING_WRITE });
      if (!authorization || authorization.businessId !== selectedBusinessId || authorization.permission !== PERMISSIONS.ACCOUNTING_WRITE) throw new Error("Accounting-period create authorization denied.");
      const capability = await versionedCapabilityRequester.request({ sessionToken, businessId: selectedBusinessId, operation: "accounting-period:create", expiresAt: new Date(Date.now() + 5 * 60 * 1000) });
      return transaction({ businessId: selectedBusinessId, actorUserId: authorization.actorUserId, capability }, (client) => client.query("select * from public.eazinvoice_create_accounting_period_v1($1,$2,$3,$4,$5::date,$6::date,$7)", [selectedBusinessId, periodType, periodKey, financialYear, startDate, endDate, notes || null]));
    },
    async transition({ sessionToken, businessId, periodId, action, reason } = {}) {
      const selectedBusinessId = requireText(businessId, "Business ID");
      const authorization = await authorizeCompany({ sessionToken, businessId: selectedBusinessId, permission: PERMISSIONS.ACCOUNTING_WRITE });
      if (!authorization || authorization.businessId !== selectedBusinessId || authorization.permission !== PERMISSIONS.ACCOUNTING_WRITE) throw new Error("Accounting-period status authorization denied.");
      const capability = await versionedCapabilityRequester.request({ sessionToken, businessId: selectedBusinessId, operation: "accounting-period:status", expiresAt: new Date(Date.now() + 5 * 60 * 1000) });
      return transaction({ businessId: selectedBusinessId, actorUserId: authorization.actorUserId, capability }, (client) => client.query("select * from public.eazinvoice_transition_accounting_period_v1($1,$2,$3,$4)", [selectedBusinessId, periodId, action, reason]));
    },
    async update({ sessionToken, businessId, periodId, startDate, endDate, financialYear, notes } = {}) {
      const selectedBusinessId = requireText(businessId, "Business ID");
      if (!Object.prototype.hasOwnProperty.call(arguments[0] || {}, "startDate")
        || !Object.prototype.hasOwnProperty.call(arguments[0] || {}, "endDate")
        || !Object.prototype.hasOwnProperty.call(arguments[0] || {}, "financialYear")
        || !Object.prototype.hasOwnProperty.call(arguments[0] || {}, "notes")) {
        throw new Error("Accounting-period update requires all editable fields.");
      }
      const authorization = await authorizeCompany({ sessionToken, businessId: selectedBusinessId, permission: PERMISSIONS.ACCOUNTING_WRITE });
      if (!authorization || authorization.businessId !== selectedBusinessId || authorization.permission !== PERMISSIONS.ACCOUNTING_WRITE) throw new Error("Accounting-period update authorization denied.");
      const capability = await versionedCapabilityRequester.request({ sessionToken, businessId: selectedBusinessId, operation: "accounting-period:update", expiresAt: new Date(Date.now() + 5 * 60 * 1000) });
      return transaction({ businessId: selectedBusinessId, actorUserId: authorization.actorUserId, capability }, (client) => client.query("select * from public.eazinvoice_update_accounting_period_v1($1,$2,$3::date,$4::date,$5,$6)", [selectedBusinessId, periodId, startDate, endDate, financialYear, notes ?? null]));
    },
  });
}
