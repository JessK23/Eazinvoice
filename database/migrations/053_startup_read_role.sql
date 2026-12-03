-- Dedicated read-only startup/schema-read role.
-- The role is provisioned separately; this migration never creates roles or databases.
BEGIN;

DO $$
DECLARE
  startup_role name := 'eazinvoice_startup_read';
  current_database_name name := current_database();
  table_name text;
  function_oid oid;
  membership_count integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = startup_role) THEN
    RAISE EXCEPTION 'Required role % must be provisioned before migration 053', startup_role;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = startup_role AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb)) THEN
    RAISE EXCEPTION 'Role % has prohibited privilege attributes', startup_role;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = startup_role AND (NOT rolcanlogin OR rolinherit OR rolreplication)) THEN
    RAISE EXCEPTION 'Role % must be LOGIN, NOINHERIT and NOREPLICATION', startup_role;
  END IF;

  SELECT count(*) INTO membership_count
  FROM pg_auth_members m
  JOIN pg_roles member_role ON member_role.oid = m.member
  WHERE member_role.rolname = startup_role;
  IF membership_count <> 0 THEN
    RAISE EXCEPTION 'Role % must not have role memberships', startup_role;
  END IF;

  IF has_schema_privilege('public', 'public', 'CREATE') THEN
    RAISE EXCEPTION 'PUBLIC CREATE on schema public prevents a safe startup-read boundary';
  END IF;

  FOR table_name IN
    SELECT format('%I.%I', n.nspname, c.relname)
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relname <> 'eazinvoice_migrations'
  LOOP
    IF has_table_privilege('public', table_name, 'SELECT')
       OR has_table_privilege('public', table_name, 'INSERT')
       OR has_table_privilege('public', table_name, 'UPDATE')
       OR has_table_privilege('public', table_name, 'DELETE') THEN
      RAISE EXCEPTION 'PUBLIC table privilege prevents a safe startup-read boundary: %', table_name;
    END IF;
  END LOOP;

  FOR table_name IN
    SELECT format('%I.%I', n.nspname, c.relname)
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'S'
  LOOP
    IF has_sequence_privilege(startup_role, table_name, 'USAGE')
       OR has_sequence_privilege(startup_role, table_name, 'SELECT')
       OR has_sequence_privilege(startup_role, table_name, 'UPDATE') THEN
      RAISE EXCEPTION 'Effective sequence privilege prevents a safe startup-read boundary: %', table_name;
    END IF;
  END LOOP;

  FOR function_oid IN
    SELECT p.oid
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
  LOOP
    IF has_function_privilege(startup_role, function_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Effective function EXECUTE privilege prevents a safe startup-read boundary: %', function_oid::regprocedure;
    END IF;
  END LOOP;

  IF has_table_privilege('public', 'public.eazinvoice_migrations', 'INSERT')
     OR has_table_privilege('public', 'public.eazinvoice_migrations', 'UPDATE')
     OR has_table_privilege('public', 'public.eazinvoice_migrations', 'DELETE') THEN
    RAISE EXCEPTION 'PUBLIC write privilege on the migration ledger is not permitted';
  END IF;

  EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I', current_database_name, startup_role);
END;
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM eazinvoice_startup_read;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM eazinvoice_startup_read;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM eazinvoice_startup_read;
REVOKE CREATE ON SCHEMA public FROM eazinvoice_startup_read;
GRANT USAGE ON SCHEMA public TO eazinvoice_startup_read;
GRANT SELECT ON TABLE public.eazinvoice_migrations TO eazinvoice_startup_read;

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('053_startup_read_role')
ON CONFLICT (migration_name) DO NOTHING;

COMMIT;
