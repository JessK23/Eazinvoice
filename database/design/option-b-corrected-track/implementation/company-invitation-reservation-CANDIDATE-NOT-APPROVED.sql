-- EAZINVOICE CANDIDATE ONLY. Depends on company memberships and entitlements.
CREATE TABLE eazinvoice_company_seat_reservations (
  id text PRIMARY KEY, company_id text NOT NULL, business_id text NOT NULL, invitation_id text, user_id text,
  reservation_status text NOT NULL DEFAULT 'reserved' CHECK (reservation_status IN ('reserved','consumed','released','expired')),
  reserved_at timestamptz NOT NULL DEFAULT now(), released_at timestamptz,
  FOREIGN KEY (company_id, business_id) REFERENCES eazinvoice_companies(id, business_id), CHECK (user_id IS NOT NULL OR invitation_id IS NOT NULL)
);
CREATE TABLE eazinvoice_company_invitations (
  id text PRIMARY KEY, company_id text NOT NULL, business_id text NOT NULL, invited_email text NOT NULL, invited_by_user_id text NOT NULL,
  company_role text NOT NULL, permissions jsonb NOT NULL DEFAULT '{}'::jsonb, token_hash text NOT NULL UNIQUE, seat_reservation_id text NOT NULL,
  invitation_status text NOT NULL DEFAULT 'pending' CHECK (invitation_status IN ('pending','accepted','cancelled','revoked','expired')),
  created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, accepted_at timestamptz, cancelled_at timestamptz, revoked_at timestamptz,
  FOREIGN KEY (company_id, business_id) REFERENCES eazinvoice_companies(id, business_id), FOREIGN KEY (business_id, invited_by_user_id) REFERENCES eazinvoice_business_memberships(business_id, user_id),
  FOREIGN KEY (seat_reservation_id) REFERENCES eazinvoice_company_seat_reservations(id), CHECK (expires_at > created_at)
);
CREATE UNIQUE INDEX company_active_user_seat_uq ON eazinvoice_company_seat_reservations(company_id, user_id) WHERE user_id IS NOT NULL AND reservation_status IN ('reserved','consumed');
CREATE OR REPLACE FUNCTION eazinvoice_lock_company_seats(p_company_id text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
BEGIN PERFORM 1 FROM eazinvoice_companies WHERE id = p_company_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Company not found' USING ERRCODE = '23503'; END IF; END; $$;
-- Future authority functions must lock the company row, lock entitlement, count
-- active members plus pending reservations, and atomically consume one existing
-- reservation. No unrestricted PUBLIC EXECUTE is proposed.
CREATE OR REPLACE FUNCTION eazinvoice_create_company_invitation(p_invitation_id text, p_reservation_id text, p_company_id text, p_business_id text, p_invited_by text, p_email text, p_role text, p_permissions jsonb, p_token_hash text, p_expires_at timestamptz) RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE v_limit integer; v_used integer; v_entitlement_status text;
BEGIN
  PERFORM eazinvoice_lock_company_seats(p_company_id);
  SELECT additional_member_limit, entitlement_status INTO v_limit, v_entitlement_status FROM eazinvoice_company_entitlements WHERE company_id = p_company_id AND business_id = p_business_id FOR UPDATE;
  IF NOT FOUND OR v_entitlement_status <> 'active' THEN RAISE EXCEPTION 'Company entitlement is unavailable' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM eazinvoice_company_memberships WHERE company_id=p_company_id AND business_id=p_business_id AND user_id=p_invited_by AND membership_status='active') THEN RAISE EXCEPTION 'Inviting membership is not authorized' USING ERRCODE = '42501'; END IF;
  SELECT count(*)::integer INTO v_used FROM eazinvoice_company_memberships WHERE company_id=p_company_id AND membership_status='active' AND company_role <> 'owner';
  v_used := v_used + (SELECT count(*)::integer FROM eazinvoice_company_seat_reservations WHERE company_id=p_company_id AND reservation_status='reserved');
  IF v_used >= v_limit THEN RAISE EXCEPTION 'No company seat is available' USING ERRCODE = '53200'; END IF;
  INSERT INTO eazinvoice_company_seat_reservations(id, company_id, business_id, invitation_id) VALUES (p_reservation_id,p_company_id,p_business_id,p_invitation_id);
  INSERT INTO eazinvoice_company_invitations(id, company_id, business_id, invited_email, invited_by_user_id, company_role, permissions, token_hash, seat_reservation_id, expires_at) VALUES (p_invitation_id,p_company_id,p_business_id,p_email,p_invited_by,p_role,p_permissions,p_token_hash,p_reservation_id,p_expires_at);
END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_accept_company_invitation(p_invitation_id text, p_user_id text, p_token_hash text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE v_inv eazinvoice_company_invitations%ROWTYPE; v_res eazinvoice_company_seat_reservations%ROWTYPE;
BEGIN
  SELECT * INTO v_inv FROM eazinvoice_company_invitations WHERE id=p_invitation_id FOR UPDATE;
  IF NOT FOUND OR v_inv.invitation_status <> 'pending' OR v_inv.expires_at <= now() OR v_inv.token_hash <> p_token_hash THEN RAISE EXCEPTION 'Invitation is invalid or expired' USING ERRCODE = '42501'; END IF;
  PERFORM eazinvoice_lock_company_seats(v_inv.company_id);
  SELECT * INTO v_res FROM eazinvoice_company_seat_reservations WHERE id=v_inv.seat_reservation_id FOR UPDATE;
  IF NOT FOUND OR v_res.reservation_status <> 'reserved' THEN RAISE EXCEPTION 'Invitation reservation is unavailable' USING ERRCODE = '23505'; END IF;
  IF EXISTS (SELECT 1 FROM eazinvoice_company_memberships WHERE company_id=v_inv.company_id AND user_id=p_user_id AND membership_status='active') THEN RAISE EXCEPTION 'Membership already active' USING ERRCODE = '23505'; END IF;
  INSERT INTO eazinvoice_company_memberships(company_id,business_id,user_id,company_role,permissions,membership_status,activated_at) VALUES (v_inv.company_id,v_inv.business_id,p_user_id,v_inv.company_role,v_inv.permissions,'active',now());
  UPDATE eazinvoice_company_seat_reservations SET reservation_status='consumed', user_id=p_user_id, released_at=now() WHERE id=v_res.id;
  UPDATE eazinvoice_company_invitations SET invitation_status='accepted', accepted_at=now() WHERE id=v_inv.id;
END; $$;
CREATE OR REPLACE FUNCTION eazinvoice_release_company_invitation(p_invitation_id text, p_target_status text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE v_inv eazinvoice_company_invitations%ROWTYPE;
BEGIN
  IF p_target_status NOT IN ('cancelled','revoked','expired') THEN RAISE EXCEPTION 'Invalid invitation release state' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_inv FROM eazinvoice_company_invitations WHERE id=p_invitation_id FOR UPDATE;
  IF NOT FOUND OR v_inv.invitation_status <> 'pending' THEN RETURN; END IF;
  PERFORM eazinvoice_lock_company_seats(v_inv.company_id);
  UPDATE eazinvoice_company_invitations SET invitation_status=p_target_status, cancelled_at=CASE WHEN p_target_status='cancelled' THEN now() ELSE cancelled_at END, revoked_at=CASE WHEN p_target_status='revoked' THEN now() ELSE revoked_at END WHERE id=v_inv.id;
  UPDATE eazinvoice_company_seat_reservations SET reservation_status=p_target_status, released_at=now() WHERE id=v_inv.seat_reservation_id AND reservation_status='reserved';
END; $$;
