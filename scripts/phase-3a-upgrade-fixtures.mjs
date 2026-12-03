export const BASELINE_FIXTURE_PLAN = Object.freeze({
  runId: "phase3a-synthetic-001",
  baseline: ["users", "administrators", "companies-a-b", "memberships-active-suspended", "customers", "invoices", "payments", "journals", "accounting-periods", "financial-years", "legacy-kyc-states", "conflicting-kyc-metadata"],
  deferredUntil: { "038_payment_allocations": ["payment-allocations"], "044_accounting_integrity_reversals_reconciliation": ["reversal-linkage-cases"] },
  postUpgrade: ["payment-allocations", "cross-company-allocation-rejections", "missing-business-allocation-rejections", "reversal-linkage-cases"],
  forbidden: ["real-production-data", "automatic-repair-of-invalid-history"]
});

export const BLOCKED_MILESTONE_A_CASES = Object.freeze({
  "UPG-20": "legacy KYC reconciliation authority is not fully implemented by 026-044",
  "UPG-21": "trusted decision authority requires separately approved authority implementation",
  "UPG-22": "trusted revocation authority requires separately approved authority implementation",
  "UPG-23": "trusted entitlement authority/reader is excluded from this rehearsal"
});

export const FIXTURE_SQL_STAGES = Object.freeze({
  baseline: Object.freeze([
    "INSERT synthetic users/admins with run-tagged IDs",
    "INSERT Company A and Company B with independent owners",
    "INSERT active and suspended memberships",
    "INSERT invoices, payments, ledger accounts, journals, periods and financial years",
    "INSERT legacy KYC states without creating authoritative decisions",
    "INSERT conflicting/missing KYC reviewer metadata without repair"
  ]),
  after038: Object.freeze(["INSERT valid payment allocations", "ATTEMPT cross-company allocation and assert rejection", "ATTEMPT missing-business allocation and assert rejection"]),
  after044: Object.freeze(["INSERT reversal-linkage cases using 044 columns", "ASSERT duplicate reversal linkage is rejected"])
});

export function fixtureStageForMigration(migrationName) {
  if (migrationName === "038_payment_allocations") return "after038";
  if (migrationName === "044_accounting_integrity_reversals_reconciliation") return "after044";
  return null;
}

export const SYNTHETIC_FIXTURES = Object.freeze({
  users: Object.freeze({ admin: ["phase3a-admin", "phase3a-admin@example.invalid"], ownerA: ["phase3a-owner-a", "phase3a-owner-a@example.invalid"], ownerB: ["phase3a-owner-b", "phase3a-owner-b@example.invalid"], memberA: ["phase3a-member-a", "phase3a-member-a@example.invalid"], memberB: ["phase3a-member-b", "phase3a-member-b@example.invalid"] }),
  companies: Object.freeze({ a: ["phase3a-company-a", "phase3a-owner-a"], b: ["phase3a-company-b", "phase3a-owner-b"] }),
  records: Object.freeze({ invoiceA: "phase3a-invoice-a", invoiceB: "phase3a-invoice-b", paymentA: "phase3a-payment-a", paymentB: "phase3a-payment-b", journalA: "phase3a-journal-a", journalB: "phase3a-journal-b", periodA: "phase3a-period-a", periodB: "phase3a-period-b" })
});

export const FIXTURE_INSERT_STEPS = Object.freeze([
  { id: "users", stage: "baseline", sql: "INSERT INTO eazinvoice_users (id,email,name,account_status,is_admin,record) VALUES ($1,$2,$3,'active',$4,$5::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-owner-a", "phase3a-owner-a@example.invalid", "Phase 3A Owner A", false, "{}"] },
  { id: "admin", stage: "baseline", sql: "INSERT INTO eazinvoice_users (id,email,name,account_status,is_admin,record) VALUES ($1,$2,$3,'active',true,$4::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-admin", "phase3a-admin@example.invalid", "Phase 3A Administrator", "{}"] },
  { id: "owner-b", stage: "baseline", sql: "INSERT INTO eazinvoice_users (id,email,name,account_status,is_admin,record) VALUES ($1,$2,$3,'active',false,$4::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-owner-b", "phase3a-owner-b@example.invalid", "Phase 3A Owner B", "{}"] },
  { id: "member-a", stage: "baseline", sql: "INSERT INTO eazinvoice_users (id,email,name,account_status,is_admin,record) VALUES ($1,$2,$3,'active',false,$4::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-member-a", "phase3a-member-a@example.invalid", "Phase 3A Member A", "{}"] },
  { id: "member-b", stage: "baseline", sql: "INSERT INTO eazinvoice_users (id,email,name,account_status,is_admin,record) VALUES ($1,$2,$3,'active',false,$4::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-member-b", "phase3a-member-b@example.invalid", "Phase 3A Member B", "{}"] },
  { id: "company-a", stage: "baseline", sql: "INSERT INTO eazinvoice_businesses (id,owner_user_id,name,status,record) VALUES ($1,$2,$3,'active',$4::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-company-a", "phase3a-owner-a", "Phase 3A Company A", "{}"] },
  { id: "company-b", stage: "baseline", sql: "INSERT INTO eazinvoice_businesses (id,owner_user_id,name,status,record) VALUES ($1,$2,$3,'active',$4::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-company-b", "phase3a-owner-b", "Phase 3A Company B", "{}"] },
  { id: "membership-a-active", stage: "baseline", sql: "INSERT INTO eazinvoice_team_members (id,owner_user_id,company_id,email,name,role,status,accepted_user_id,record) VALUES ($1,$2,$3,$4,$5,'viewer','active',$6,$7::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-membership-a-active", "phase3a-owner-a", "phase3a-company-a", "phase3a-member-a@example.invalid", "Phase 3A Member A", "phase3a-member-a", "{}"] },
  { id: "membership-b-suspended-history", stage: "baseline", sql: "INSERT INTO eazinvoice_team_members (id,owner_user_id,company_id,email,name,role,status,accepted_user_id,record) VALUES ($1,$2,$3,$4,$5,'viewer','removed',$6,$7::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-membership-b-suspended", "phase3a-owner-b", "phase3a-company-b", "phase3a-member-b@example.invalid", "Phase 3A Member B", "phase3a-member-b", JSON.stringify({ historicalStatus: "suspended", accessRevoked: true })] },
  { id: "invoice-a", stage: "baseline", sql: "INSERT INTO eazinvoice_invoices (id,business_id,owner_user_id,invoice_number,status,total,record) VALUES ($1,$2,$3,$4,'finalized',100,$5::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-invoice-a", "phase3a-company-a", "phase3a-owner-a", "PHASE3A-A-001", "{}"] },
  { id: "invoice-b", stage: "baseline", sql: "INSERT INTO eazinvoice_invoices (id,business_id,owner_user_id,invoice_number,status,total,record) VALUES ($1,$2,$3,$4,'finalized',200,$5::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-invoice-b", "phase3a-company-b", "phase3a-owner-b", "PHASE3A-B-001", "{}"] },
  { id: "payment-a", stage: "baseline", sql: "INSERT INTO eazinvoice_payments (id,business_id,owner_user_id,amount,status,record) VALUES ($1,$2,$3,100,'completed',$4::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-payment-a", "phase3a-company-a", "phase3a-owner-a", "{}"] },
  { id: "payment-b", stage: "baseline", sql: "INSERT INTO eazinvoice_payments (id,business_id,owner_user_id,amount,status,record) VALUES ($1,$2,$3,200,'completed',$4::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-payment-b", "phase3a-company-b", "phase3a-owner-b", "{}"] },
  { id: "journal-a", stage: "baseline", sql: "INSERT INTO eazinvoice_journal_entries (id,owner_user_id,company_id,journal_number,journal_date,narration,status,total_debit,total_credit,source_type,source_id,record) VALUES ($1,$2,$3,$4,CURRENT_DATE,$5,'posted',100,100,'payment',$6,$7::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-journal-a", "phase3a-owner-a", "phase3a-company-a", "PHASE3A-J-A", "Phase 3A payment journal A", "phase3a-payment-a", "{}"] },
  { id: "journal-b", stage: "baseline", sql: "INSERT INTO eazinvoice_journal_entries (id,owner_user_id,company_id,journal_number,journal_date,narration,status,total_debit,total_credit,source_type,source_id,record) VALUES ($1,$2,$3,$4,CURRENT_DATE,$5,'posted',200,200,'payment',$6,$7::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-journal-b", "phase3a-owner-b", "phase3a-company-b", "PHASE3A-J-B", "Phase 3A payment journal B", "phase3a-payment-b", "{}"] },
  { id: "legacy-kyc", stage: "baseline", sql: "UPDATE eazinvoice_businesses SET record = record || $2::jsonb WHERE id = $1", params: ["phase3a-company-a", JSON.stringify({ kycStatus: "verified", reviewStatus: "approved", reviewedAt: "", reviewedByUserId: "" })] }
  ,{ id: "allocation-a", stage: "after038", sql: "INSERT INTO eazinvoice_payment_allocations (id,business_id,payment_id,invoice_id,allocated_amount,currency,status,idempotency_key,created_by_user_id) VALUES ($1,$2,$3,$4,100,'INR','active',$5,$6) ON CONFLICT (id) DO NOTHING", params: ["phase3a-allocation-a", "phase3a-company-a", "phase3a-payment-a", "phase3a-invoice-a", "phase3a-allocation-a-v1", "phase3a-owner-a"] },
  { id: "reversal-journal-a", stage: "after044", sql: "INSERT INTO eazinvoice_journal_entries (id,owner_user_id,company_id,journal_number,journal_date,narration,status,total_debit,total_credit,source_type,source_id,reverses_journal_id,record) VALUES ($1,$2,$3,$4,CURRENT_DATE,$5,'posted',100,100,'reversal',$6,$7,$8::jsonb) ON CONFLICT (id) DO NOTHING", params: ["phase3a-journal-a-reversal", "phase3a-owner-a", "phase3a-company-a", "PHASE3A-J-A-REV", "Phase 3A reversal journal A", "phase3a-payment-a", "phase3a-journal-a", "{}"] }
]);

export const FIXTURE_STAGE_ORDER = Object.freeze({ baseline: 25, after038: 38, after044: 44 });
export function validateFixtureScheduling(step, appliedMigrationNumber) {
  const required = FIXTURE_STAGE_ORDER[step.stage] ?? 0;
  if (Number(appliedMigrationNumber) < required) throw new Error(`Fixture ${step.id} requires migration ${required}`);
  return true;
}

export async function insertSyntheticFixtures(client, stage = "baseline") {
  if (!client || typeof client.query !== "function") throw new Error("Fixture insertion requires an injected PostgreSQL client");
  for (const step of FIXTURE_INSERT_STEPS.filter((entry) => entry.stage === stage)) await client.query(step.sql, step.params);
  return { stage, inserted: FIXTURE_INSERT_STEPS.filter((entry) => entry.stage === stage).map((entry) => entry.id), runId: BASELINE_FIXTURE_PLAN.runId };
}

export const BOUNDARY_FIXTURE_VERIFICATIONS = Object.freeze({
  after038: [
    { id: "allocation-a", sql: "SELECT id, business_id, payment_id, invoice_id, allocated_amount, currency, idempotency_key FROM eazinvoice_payment_allocations WHERE id=$1 AND business_id=$2 AND payment_id=$3 AND invoice_id=$4 AND allocated_amount=$5 AND currency='INR' AND idempotency_key=$6", params: ["phase3a-allocation-a", "phase3a-company-a", "phase3a-payment-a", "phase3a-invoice-a", 100, "phase3a-allocation-a-v1"] }
  ],
  after044: [
    { id: "reversal-journal-a", sql: "SELECT id, company_id, reverses_journal_id, total_debit, total_credit FROM eazinvoice_journal_entries WHERE id=$1 AND company_id=$2 AND reverses_journal_id=$3 AND total_debit=total_credit", params: ["phase3a-journal-a-reversal", "phase3a-company-a", "phase3a-journal-a"] }
  ]
});

export async function verifyBoundaryFixtures(client, stage) {
  if (!client || typeof client.query !== "function") throw new Error("Boundary verification requires an injected PostgreSQL client");
  const verified = [];
  for (const fixture of BOUNDARY_FIXTURE_VERIFICATIONS[stage] || []) {
    const result = await client.query(fixture.sql, fixture.params);
    if (!result.rows?.length) throw new Error(`Boundary fixture verification failed: ${fixture.id}`);
    verified.push(fixture.id);
  }
  return { stage, verified };
}
