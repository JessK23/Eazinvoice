-- EAZINVOICE DESIGN ARTIFACT ONLY. READ-ONLY AUDIT SPECIFICATION.
-- Do not execute, register or use for backfill.

-- Future audit categories: missing user/company ownership; business-scoped
-- ambiguity; invalid parent-company links; duplicate requests/events;
-- orphaned documents; cross-company submissions/decisions; status/history
-- inconsistencies; recreated-account/email-reuse collisions; and records that
-- may be genuine parent-level records. Results must be classified as user,
-- company, genuine-parent, deterministic, ambiguous, conflicting or missing.
-- No UPDATE, DELETE, INSERT, assignment, copying or email-based inference.
