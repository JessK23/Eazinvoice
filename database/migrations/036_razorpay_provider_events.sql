BEGIN;

CREATE TABLE IF NOT EXISTS eazinvoice_provider_events (
  id text PRIMARY KEY,
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  business_id text,
  subscription_id text,
  provider_order_id text,
  provider_payment_id text,
  event_type text NOT NULL,
  verification_status text NOT NULL DEFAULT 'unverified',
  processing_status text NOT NULL DEFAULT 'received',
  attempt_count integer NOT NULL DEFAULT 0,
  applied_transition text,
  error_category text,
  provider_occurred_at timestamptz,
  processed_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_event_id)
);

CREATE INDEX IF NOT EXISTS eazinvoice_provider_events_payment_idx
  ON eazinvoice_provider_events (provider, provider_payment_id);

CREATE INDEX IF NOT EXISTS eazinvoice_provider_events_subscription_idx
  ON eazinvoice_provider_events (subscription_id, created_at DESC);

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('036_razorpay_provider_events')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
