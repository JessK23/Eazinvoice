import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { classifyOwnershipAuditIssue, validateAccountingOwnership, validateAllocation, validateFinancialOperation, validateInterCompanyPayment, validateSameCompanyReference } from "../apps/api/src/company-accounting-integrity-contract.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const draftFiles = ["company-accounting-ownership-DRAFT-NOT-EXECUTABLE.sql", "company-accounting-integrity-DRAFT-NOT-EXECUTABLE.sql", "historical-accounting-ownership-audit-DRAFT-NOT-EXECUTABLE.sql"];
const company = { companyId: "co_a", businessId: "biz_1" };
const other = { companyId: "co_b", businessId: "biz_1" };

test("accounting ownership requires distinct canonical identities", () => {
  assert.equal(validateAccountingOwnership({ record: { companyId: "co_a", businessId: "biz_1" }, company, operation: "invoice.create" }).companyId, "co_a");
  assert.throws(() => validateAccountingOwnership({ record: { companyId: "biz_1", businessId: "biz_1" }, company, operation: "invoice.create" }), /distinct/);
  assert.throws(() => validateAccountingOwnership({ record: { companyId: "co_b", businessId: "biz_1" }, company, operation: "invoice.create" }), /does not match/);
});
test("financial references are same-company only", () => {
  assert.equal(validateSameCompanyReference({ source: company, target: company, relationship: "invoice/customer" }), true);
  assert.throws(() => validateSameCompanyReference({ source: company, target: other, relationship: "invoice/customer" }), /Cross-company/);
});
test("financial capability and open-period checks are operation scoped", () => {
  const selection = { userId: "u1", ...company };
  const capability = { userId: "u1", ...company, operation: "payment.allocate" };
  assert.equal(validateFinancialOperation({ selection, capability, operation: "payment.allocate" }), true);
  assert.throws(() => validateFinancialOperation({ selection, capability, operation: "invoice.post" }), /scope/);
  assert.throws(() => validateFinancialOperation({ selection, capability, operation: "payment.allocate", periodStatus: "closed" }), /not open/);
});
test("allocation is bounded, idempotent and same-company", () => {
  assert.equal(validateAllocation({ payment: { ...company, unallocatedAmount: 100 }, invoice: { ...company, outstandingAmount: 80 }, allocationAmount: 50, idempotencyKey: "idem-1" }), true);
  assert.throws(() => validateAllocation({ payment: { ...company, unallocatedAmount: 10 }, invoice: { ...company, outstandingAmount: 80 }, allocationAmount: 50, idempotencyKey: "idem-2" }), /exceeds/);
  assert.throws(() => validateAllocation({ payment: company, invoice: other, allocationAmount: 1, idempotencyKey: "idem-3" }), /Cross-company/);
});
test("inter-company workflow is explicit and does not grant ledger visibility", () => {
  const result = validateInterCompanyPayment({ sourceCompanyId: "co_a", destinationCompanyId: "co_b", authorization: { sourceCompanyId: "co_a", destinationCompanyId: "co_b" }, idempotencyKey: "x-1" });
  assert.equal(result.ledgerVisibility, "source-only");
  assert.throws(() => validateInterCompanyPayment({ sourceCompanyId: "co_a", destinationCompanyId: "co_a", authorization: { sourceCompanyId: "co_a", destinationCompanyId: "co_a" }, idempotencyKey: "x-2" }), /distinct/);
});
test("ownership audit classifications are explicit", () => { for (const issue of ["deterministic", "ambiguous", "conflicting", "missing", "legitimate-inter-company", "invalid"]) assert.equal(classifyOwnershipAuditIssue(issue), issue); assert.throws(() => classifyOwnershipAuditIssue("default-company"), /Unknown/); });
test("draft artifacts are isolated and non-operational", () => {
  for (const name of draftFiles) { const sql = fs.readFileSync(path.join(root, "database", "design", name), "utf8"); assert.match(sql, /NOT AN EXECUTABLE|DO NOT EXECUTE/i); if (name !== "historical-accounting-ownership-audit-DRAFT-NOT-EXECUTABLE.sql") assert.doesNotMatch(sql, /\b(UPDATE|DELETE|INSERT)\b/i); assert.doesNotMatch(sql, /\b(BEGIN|COMMIT|ROLLBACK)\s*;/i); }
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "database", "migration-manifest-026-034.json"), "utf8")); for (const name of draftFiles) assert.equal(manifest.migrations.includes(name), false);
});
test("supporting contract is not imported by startup", () => { const server = fs.readFileSync(path.join(root, "apps", "api", "src", "server.js"), "utf8"); assert.doesNotMatch(server, /company-accounting-integrity-contract/); });
