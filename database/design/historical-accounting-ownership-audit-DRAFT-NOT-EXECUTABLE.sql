-- EAZINVOICE DESIGN ARTIFACT ONLY. READ-ONLY AUDIT DRAFT; DO NOT EXECUTE.
-- Future review queries must report, never repair, ambiguous ownership.

-- Required audit categories:
-- missing business_id/company_id; invalid parent-company pairs; collapsed
-- identifiers; orphaned references; cross-company references; duplicate
-- documents/provider events; invalid allocations/refunds/reversals; unbalanced
-- journals; invalid periods; inconsistent balances; ambiguous ownership.
-- Results must be classified as deterministic, ambiguous, conflicting,
-- missing, legitimate inter-company workflow, or invalid.

-- No UPDATE, DELETE, INSERT, ALTER, ownership assignment, or default-company
-- inference is permitted in any future audit implementation.
