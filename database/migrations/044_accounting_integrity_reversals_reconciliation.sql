BEGIN;

ALTER TABLE eazinvoice_journal_entries
  ADD COLUMN IF NOT EXISTS reverses_journal_id text,
  ADD COLUMN IF NOT EXISTS reversal_journal_id text;

CREATE UNIQUE INDEX IF NOT EXISTS eazinvoice_journal_reversal_once_idx
  ON eazinvoice_journal_entries (business_id, reverses_journal_id)
  WHERE business_id IS NOT NULL AND reverses_journal_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS eazinvoice_journal_source_lookup_idx
  ON eazinvoice_journal_entries (business_id, source_type, source_id);

INSERT INTO eazinvoice_migrations (migration_name)
VALUES ('044_accounting_integrity_reversals_reconciliation')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
