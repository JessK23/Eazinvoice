-- EAZINVOICE DESIGN ARTIFACT ONLY
-- NOT AN EXECUTABLE MIGRATION. Do not add to any manifest or migration path.
-- Transaction contract: future runner-managed transaction; no BEGIN/COMMIT/ROLLBACK.
-- Depends on the unapproved canonical-company-foundation draft.

-- The billing system remains authoritative for plan and subscription ownership.
-- This table records the company-specific entitlement projection only after
-- billing-scope decisions and provisioning authority are separately approved.
CREATE TABLE eazinvoice_company_entitlement_projections (
  company_id text PRIMARY KEY,
  business_id text NOT NULL,
  subscription_id text NOT NULL,
  plan text NOT NULL,
  additional_member_limit integer NOT NULL,
  entitlement_status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, business_id)
    REFERENCES eazinvoice_companies(id, business_id),
  CHECK (plan IN ('free', 'standard', 'pro', 'business')),
  CHECK ((plan IN ('free', 'standard') AND additional_member_limit = 0)
      OR (plan = 'pro' AND additional_member_limit = 2)
      OR (plan = 'business' AND additional_member_limit = 4)),
  CHECK (entitlement_status IN ('active', 'paused', 'expired'))
);

CREATE TABLE eazinvoice_company_seat_reservations (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  business_id text NOT NULL,
  invitation_id text,
  user_id text,
  reservation_status text NOT NULL DEFAULT 'reserved',
  reserved_at timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz,
  FOREIGN KEY (company_id, business_id)
    REFERENCES eazinvoice_companies(id, business_id),
  CHECK (reservation_status IN ('reserved', 'consumed', 'released', 'expired')),
  CHECK (user_id IS NOT NULL OR invitation_id IS NOT NULL)
);

CREATE UNIQUE INDEX eazinvoice_company_active_user_seat_uq
  ON eazinvoice_company_seat_reservations (company_id, user_id)
  WHERE reservation_status IN ('reserved', 'consumed') AND user_id IS NOT NULL;

CREATE TABLE eazinvoice_company_invitations (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  business_id text NOT NULL,
  invited_email text NOT NULL,
  invited_by_user_id text NOT NULL,
  company_role text NOT NULL,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  token_hash text NOT NULL UNIQUE,
  invitation_status text NOT NULL DEFAULT 'pending',
  seat_reservation_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz,
  FOREIGN KEY (company_id, business_id)
    REFERENCES eazinvoice_companies(id, business_id),
  FOREIGN KEY (business_id, invited_by_user_id)
    REFERENCES eazinvoice_business_memberships(business_id, user_id),
  CHECK (invitation_status IN ('pending', 'accepted', 'revoked', 'expired', 'cancelled')),
  CHECK (expires_at > created_at)
);

-- Future acceptance must atomically consume one existing reservation and create
-- one company membership. It must not create a user for an unknown email.
-- Suspension releases a seat; reactivation requires a fresh capacity check.
-- No invitation delivery, authentication behavior or authorization activation
-- is included in this design artifact.
