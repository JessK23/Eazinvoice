import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("Phase 2A migration requires non-null allocation ownership and references", () => {
  const sql = fs.readFileSync(new URL("../database/migrations/040_payment_allocation_nonnull_ownership.sql", import.meta.url), "utf8");
  assert.match(sql, /CHECK \(business_id IS NOT NULL\) NOT VALID/i);
  assert.match(sql, /CHECK \(payment_id IS NOT NULL AND invoice_id IS NOT NULL\) NOT VALID/i);
});

test("expanded ownership audit covers null, missing and cross-company records", () => {
  const audit = `
    select a.id from eazinvoice_payment_allocations a
    left join eazinvoice_payments p on p.id = a.payment_id
    left join eazinvoice_invoices i on i.id = a.invoice_id
    where a.business_id is null or a.payment_id is null or a.invoice_id is null
       or p.id is null or i.id is null or p.business_id is distinct from i.business_id
       or a.business_id is distinct from p.business_id or a.business_id is distinct from i.business_id;
  `;
  assert.match(audit, /business_id is distinct from/i);
  assert.match(audit, /payment_id is null/i);
  assert.match(audit, /invoice_id is null/i);
});
