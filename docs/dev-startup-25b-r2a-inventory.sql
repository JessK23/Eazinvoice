-- DEV-STARTUP-25B-R2-A1-FINAL
-- Read-only shared-cluster role inventory. Execute only against 127.0.0.1:5432/postgres.

BEGIN READ ONLY;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '5s';

SELECT set_config(
  'eazinvoice.approved_inventory_role',
  :'approved_inventory_role',
  true
);

SELECT
  current_database() AS database_name,
  session_user AS authenticated_role,
  current_user AS connected_role,
  current_setting('server_version_num')::integer AS server_version_num,
  inet_server_addr()::text AS server_address,
  inet_server_port() AS server_port;

DO $$
DECLARE
  expected_role text := current_setting('eazinvoice.approved_inventory_role', true);
  inspected_role pg_roles%ROWTYPE;
  membership_count integer;
BEGIN
  IF current_database() <> 'postgres'
     OR expected_role IS NULL
     OR expected_role !~ '^eazinvoice_[a-z0-9_]+$'
     OR session_user <> expected_role
     OR current_user <> expected_role
     OR session_user <> current_user
     OR inet_server_addr()::text <> '127.0.0.1'
     OR inet_server_port() <> 5432
     OR current_setting('server_version_num')::integer < 170000
     OR current_setting('server_version_num')::integer >= 180000
     OR NOT EXISTS (
       SELECT 1 FROM pg_roles
       WHERE rolname = expected_role
         AND rolcanlogin
         AND NOT rolsuper
         AND NOT rolbypassrls
         AND NOT rolreplication
         AND NOT rolcreaterole
         AND NOT rolcreatedb
     ) THEN
    RAISE EXCEPTION 'Inventory identity guard failed';
  END IF;

  SELECT * INTO inspected_role FROM pg_roles WHERE rolname = expected_role;
  SELECT count(*) INTO membership_count
  FROM pg_auth_members
  WHERE member = inspected_role.oid OR roleid = inspected_role.oid;
  IF membership_count <> 0 THEN
    RAISE EXCEPTION 'Inspection role has unexpected memberships';
  END IF;
END
$$;

WITH approved_roles(rolname, candidate_only) AS (
  VALUES
    ('eazinvoice_bootstrap_owner', false),
    ('eazinvoice_provisioner', false),
    ('eazinvoice_tenant_runtime', false),
    ('eazinvoice_tenant_broker', false),
    ('eazinvoice_session_lifecycle', false),
    ('eazinvoice_session_registry_owner', false),
    ('eazinvoice_global_security_audit_owner', false),
    ('eazinvoice_global_security_audit_writer', false),
    ('eazinvoice_global_state_service', false),
    ('eazinvoice_startup_read', false),
    ('eazinvoice_accounting_writer', true),
    ('eazinvoice_entitlement_reader', true),
    ('eazinvoice_kyc_authority', true),
    ('eazinvoice_kyc_writer', true),
    ('eazinvoice_dev_acceptance_owner', false)
)
SELECT
  approved.rolname,
  approved.candidate_only,
  roles.oid IS NOT NULL AS exists,
  roles.rolcanlogin,
  roles.rolinherit,
  roles.rolreplication,
  roles.rolsuper,
  roles.rolbypassrls,
  roles.rolcreatedb,
  roles.rolcreaterole,
  roles.rolconnlimit,
  roles.rolvaliduntil
FROM approved_roles approved
LEFT JOIN pg_roles roles ON roles.rolname = approved.rolname
ORDER BY approved.candidate_only, approved.rolname;

-- EazInvoice roles as members of another role.
SELECT
  member_role.rolname AS eazinvoice_member_role,
  parent_role.rolname AS granted_parent_role,
  membership.admin_option,
  membership.inherit_option,
  membership.set_option
FROM pg_auth_members membership
JOIN pg_roles member_role ON member_role.oid = membership.member
JOIN pg_roles parent_role ON parent_role.oid = membership.roleid
WHERE member_role.rolname IN (
  'eazinvoice_bootstrap_owner', 'eazinvoice_provisioner',
  'eazinvoice_tenant_runtime', 'eazinvoice_tenant_broker',
  'eazinvoice_session_lifecycle', 'eazinvoice_session_registry_owner',
  'eazinvoice_global_security_audit_owner', 'eazinvoice_global_security_audit_writer',
  'eazinvoice_global_state_service', 'eazinvoice_startup_read',
  'eazinvoice_accounting_writer', 'eazinvoice_entitlement_reader',
  'eazinvoice_kyc_authority', 'eazinvoice_kyc_writer',
  'eazinvoice_dev_acceptance_owner'
)
ORDER BY member_role.rolname, parent_role.rolname;

-- Another role as a member of an EazInvoice role.
SELECT
  member_role.rolname AS member_role,
  parent_role.rolname AS eazinvoice_granted_parent_role,
  membership.admin_option,
  membership.inherit_option,
  membership.set_option
FROM pg_auth_members membership
JOIN pg_roles member_role ON member_role.oid = membership.member
JOIN pg_roles parent_role ON parent_role.oid = membership.roleid
WHERE parent_role.rolname IN (
  'eazinvoice_bootstrap_owner', 'eazinvoice_provisioner',
  'eazinvoice_tenant_runtime', 'eazinvoice_tenant_broker',
  'eazinvoice_session_lifecycle', 'eazinvoice_session_registry_owner',
  'eazinvoice_global_security_audit_owner', 'eazinvoice_global_security_audit_writer',
  'eazinvoice_global_state_service', 'eazinvoice_startup_read',
  'eazinvoice_accounting_writer', 'eazinvoice_entitlement_reader',
  'eazinvoice_kyc_authority', 'eazinvoice_kyc_writer',
  'eazinvoice_dev_acceptance_owner'
)
ORDER BY parent_role.rolname, member_role.rolname;

-- Ownership is reported separately from ACL grants.
SELECT
  database_name,
  owner_role,
  datallowconn,
  datistemplate
FROM (
  SELECT
    datname AS database_name,
    pg_get_userbyid(datdba) AS owner_role,
    datallowconn,
    datistemplate
  FROM pg_database
  WHERE datname IN ('postgres', 'eazinvoice_dev_acceptance_01')
) database_ownership
ORDER BY database_name;

-- Direct named-role database ACL grants.
SELECT
  database_name,
  grantee_role,
  privilege_type,
  is_grantable
FROM (
  SELECT
    database_catalog.datname AS database_name,
    grantee.rolname AS grantee_role,
    exploded.privilege_type,
    exploded.is_grantable
  FROM pg_database database_catalog
  CROSS JOIN LATERAL aclexplode(
    COALESCE(database_catalog.datacl, acldefault('d', database_catalog.datdba))
  ) exploded
  JOIN pg_roles grantee ON grantee.oid = exploded.grantee
  WHERE database_catalog.datname IN ('postgres', 'eazinvoice_dev_acceptance_01')
    AND grantee.rolname IN (
      'eazinvoice_bootstrap_owner', 'eazinvoice_provisioner',
      'eazinvoice_tenant_runtime', 'eazinvoice_tenant_broker',
      'eazinvoice_session_lifecycle', 'eazinvoice_session_registry_owner',
      'eazinvoice_global_security_audit_owner', 'eazinvoice_global_security_audit_writer',
      'eazinvoice_global_state_service', 'eazinvoice_startup_read',
      'eazinvoice_accounting_writer', 'eazinvoice_entitlement_reader',
      'eazinvoice_kyc_authority', 'eazinvoice_kyc_writer',
      'eazinvoice_dev_acceptance_owner'
    )
) direct_named_acl
ORDER BY database_name, grantee_role, privilege_type;

-- Direct PUBLIC database ACL grants. PUBLIC is grantee OID zero.
SELECT
  database_catalog.datname AS database_name,
  exploded.privilege_type,
  exploded.is_grantable
FROM pg_database database_catalog
CROSS JOIN LATERAL aclexplode(
  COALESCE(database_catalog.datacl, acldefault('d', database_catalog.datdba))
) exploded
WHERE exploded.grantee = 0
  AND database_catalog.datname IN ('postgres', 'eazinvoice_dev_acceptance_01')
ORDER BY database_name, privilege_type;

-- Effective database privileges for actual roles; PUBLIC is never passed here.
SELECT
  roles.rolname AS role_name,
  has_database_privilege(roles.rolname, 'postgres', 'CONNECT') AS postgres_connect,
  has_database_privilege(roles.rolname, 'postgres', 'CREATE') AS postgres_create,
  has_database_privilege(roles.rolname, 'postgres', 'TEMPORARY') AS postgres_temporary,
  has_database_privilege(roles.rolname, 'eazinvoice_dev_acceptance_01', 'CONNECT') AS acceptance_connect,
  has_database_privilege(roles.rolname, 'eazinvoice_dev_acceptance_01', 'CREATE') AS acceptance_create,
  has_database_privilege(roles.rolname, 'eazinvoice_dev_acceptance_01', 'TEMPORARY') AS acceptance_temporary
FROM pg_roles roles
WHERE roles.rolname IN (
  'eazinvoice_bootstrap_owner', 'eazinvoice_provisioner',
  'eazinvoice_tenant_runtime', 'eazinvoice_tenant_broker',
  'eazinvoice_session_lifecycle', 'eazinvoice_session_registry_owner',
  'eazinvoice_global_security_audit_owner', 'eazinvoice_global_security_audit_writer',
  'eazinvoice_global_state_service', 'eazinvoice_startup_read',
  'eazinvoice_accounting_writer', 'eazinvoice_entitlement_reader',
  'eazinvoice_kyc_authority', 'eazinvoice_kyc_writer',
  'eazinvoice_dev_acceptance_owner'
)
ORDER BY roles.rolname;

COMMIT;
