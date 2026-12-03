// Offline/design contract only. Not imported by startup or operational routes.
export const COMPANY_ACCOUNTING_CONTRACT_VERSION = 1;

const required = (value, name) => {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${name} is required.`);
  return value;
};

export function validateAccountingOwnership({ record, company, operation }) {
  required(operation, "operation");
  if (!record || !company) throw new Error("Accounting ownership context is required.");
  if (record.companyId === record.businessId) throw new Error("Company and business identities must remain distinct.");
  if (record.companyId !== company.companyId || record.businessId !== company.businessId) {
    throw new Error("Accounting record ownership does not match the selected company.");
  }
  if (record.ownershipMutable === true) throw new Error("Accounting ownership is immutable.");
  return Object.freeze({ companyId: company.companyId, businessId: company.businessId, operation });
}

export function validateSameCompanyReference({ source, target, relationship }) {
  required(relationship, "relationship");
  if (!source || !target || source.companyId !== target.companyId || source.businessId !== target.businessId) {
    throw new Error(`Cross-company ${relationship} reference is rejected.`);
  }
  return true;
}

export function validateFinancialOperation({ selection, capability, operation, periodStatus = "open" }) {
  if (!selection?.companyId || !selection.businessId || !selection.userId) throw new Error("Company accounting context is required.");
  if (!capability || capability.companyId !== selection.companyId || capability.businessId !== selection.businessId || capability.userId !== selection.userId || capability.operation !== operation) throw new Error("Accounting capability scope is invalid.");
  if (periodStatus !== "open") throw new Error("Accounting period is not open.");
  return true;
}

export function validateAllocation({ payment, invoice, allocationAmount, idempotencyKey }) {
  validateSameCompanyReference({ source: payment, target: invoice, relationship: "payment allocation" });
  if (!Number.isFinite(allocationAmount) || allocationAmount <= 0) throw new Error("Allocation amount is invalid.");
  if (allocationAmount > Number(payment.unallocatedAmount) || allocationAmount > Number(invoice.outstandingAmount)) throw new Error("Allocation exceeds available balance.");
  required(idempotencyKey, "idempotencyKey");
  return true;
}

export function validateInterCompanyPayment({ sourceCompanyId, destinationCompanyId, authorization, idempotencyKey }) {
  required(sourceCompanyId, "sourceCompanyId"); required(destinationCompanyId, "destinationCompanyId"); required(idempotencyKey, "idempotencyKey");
  if (sourceCompanyId === destinationCompanyId) throw new Error("Inter-company payment requires distinct companies.");
  if (!authorization?.sourceCompanyId || authorization.sourceCompanyId !== sourceCompanyId || authorization.destinationCompanyId !== destinationCompanyId) throw new Error("Inter-company authorization is invalid.");
  return Object.freeze({ sourceCompanyId, destinationCompanyId, idempotencyKey, ledgerVisibility: "source-only" });
}

export function classifyOwnershipAuditIssue(issue) {
  const allowed = ["deterministic", "ambiguous", "conflicting", "missing", "legitimate-inter-company", "invalid"];
  if (!allowed.includes(issue)) throw new Error("Unknown ownership-audit classification.");
  return issue;
}
