import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("company-integrity migration prepares composite allocation foreign keys", () => {
  const sql = fs.readFileSync(new URL("../database/migrations/039_payment_allocation_company_integrity.sql", import.meta.url), "utf8");
  assert.match(sql, /FOREIGN KEY \(business_id, payment_id\)/i);
  assert.match(sql, /FOREIGN KEY \(business_id, invoice_id\)/i);
  assert.match(sql, /NOT VALID/i);
  assert.match(sql, /preflight/i);
});
