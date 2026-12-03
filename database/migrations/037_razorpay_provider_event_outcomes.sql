BEGIN;
ALTER TABLE eazinvoice_provider_events ADD COLUMN IF NOT EXISTS transition_outcome text;
ALTER TABLE eazinvoice_provider_events ADD COLUMN IF NOT EXISTS reason_code text;
ALTER TABLE eazinvoice_provider_events ADD COLUMN IF NOT EXISTS provider_occurred_at timestamptz;
INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('037_razorpay_provider_event_outcomes')
ON CONFLICT (migration_name) DO NOTHING;
COMMIT;
