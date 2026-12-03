-- DEV-STARTUP-25B-R2-A1-FINAL
-- Read-only identity preflight. Execute only against 127.0.0.1:5432/postgres.
-- The wrapper supplies approved_inventory_role through psql -v.

BEGIN READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '5s';

SELECT set_config(
  'eazinvoice.approved_inventory_role',
  :'approved_inventory_role',
  true
);

DO $$
DECLARE
  expected_role text := current_setting('eazinvoice.approved_inventory_role', true);
  role_record pg_roles%ROWTYPE;
  membership_count integer;
BEGIN
  IF expected_role IS NULL
     OR btrim(expected_role) = ''
     OR expected_role LIKE '<%'
     OR expected_role !~ '^eazinvoice_[a-z0-9_]+$' THEN
    RAISE EXCEPTION 'Approved inspection role is missing or invalid';
  END IF;

  IF current_database() <> 'postgres' THEN
    RAISE EXCEPTION 'Unexpected inventory database: %', current_database();
  END IF;

  IF inet_server_addr()::text <> '127.0.0.1'
     OR inet_server_port() <> 5432 THEN
    RAISE EXCEPTION 'Unexpected PostgreSQL endpoint';
  END IF;

  IF current_setting('server_version_num')::integer < 170000
     OR current_setting('server_version_num')::integer >= 180000 THEN
    RAISE EXCEPTION 'PostgreSQL 17.x is required';
  END IF;

  IF session_user <> expected_role
     OR current_user <> expected_role
     OR session_user <> current_user THEN
    RAISE EXCEPTION 'Authenticated or effective role does not match approved inspection role';
  END IF;

  SELECT * INTO role_record
  FROM pg_roles
  WHERE rolname = expected_role;

  IF NOT FOUND
     OR NOT role_record.rolcanlogin
     OR role_record.rolsuper
     OR role_record.rolbypassrls
     OR role_record.rolreplication
     OR role_record.rolcreaterole
     OR role_record.rolcreatedb THEN
    RAISE EXCEPTION 'Inspection role is missing or privileged';
  END IF;

  SELECT count(*) INTO membership_count
  FROM pg_auth_members
  WHERE member = role_record.oid
     OR roleid = role_record.oid;

  IF membership_count <> 0 THEN
    RAISE EXCEPTION 'Inspection role has unexpected memberships';
  END IF;
END
$$;

SELECT
  current_database() AS verified_database,
  session_user AS verified_session_user,
  current_user AS verified_role,
  inet_server_addr()::text AS verified_address,
  inet_server_port() AS verified_port,
  current_setting('server_version_num')::integer AS verified_server_version_num;

COMMIT;
