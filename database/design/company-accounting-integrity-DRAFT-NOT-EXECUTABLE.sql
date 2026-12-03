-- EAZINVOICE DESIGN ARTIFACT ONLY. NOT AN EXECUTABLE MIGRATION.
-- Draft constraints and authority contracts; do not execute or discover.

-- Future company-scoped integrity requirements:
-- * same-company customer/invoice, vendor/bill, payment/allocation and
--   payment/invoice references;
-- * same-company credit-note, refund, reversal, journal/period/account,
--   bank/cash and reconciliation references;
-- * company-specific document uniqueness where the current product contract
--   permits it; preserve legitimate external-provider uniqueness;
-- * closed-period and ownership changes rejected by authoritative functions;
-- * posting is atomic and balanced where double-entry accounting applies;
-- * idempotency keys and provider-event identities are scoped to their real
--   provider contract, not guessed to be company-local.

-- A future inter-company payment must reference source and destination
-- companies through a separate auditable workflow and must not become an
-- ordinary allocation or grant ledger visibility.
