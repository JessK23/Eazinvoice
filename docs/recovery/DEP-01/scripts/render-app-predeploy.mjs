import { createRequire } from 'node:module';
import { safeDatabaseMetadata } from './postgres-check-helpers.mjs';
import { RENDER_COMPATIBILITY_CONTRACT } from './render-compatibility-contract.mjs';

const require = createRequire(import.meta.url);
const { Client } = require('pg');

const READ_ONLY_QUERIES = Object.freeze({
  identity: 'select current_database() as database_name, current_user as role_name, current_setting(\'server_version_num\') as server_version_num',
  tables: "select table_name from information_schema.tables where table_schema = 'public' and table_name = any($1::text[]) order by table_name",
  columns: "select table_name, column_name, data_type, is_nullable from information_schema.columns where table_schema = 'public' and table_name = any($1::text[]) order by table_name, ordinal_position",
  constraints: "select t.relname as table_name, c.conname, c.contype from pg_catalog.pg_constraint c join pg_catalog.pg_class t on t.oid = c.conrelid join pg_catalog.pg_namespace n on n.oid=t.relnamespace where n.nspname='public' and t.relname = any($1::name[]) order by t.relname,c.conname",
  indexes: "select tablename as table_name, indexname from pg_catalog.pg_indexes where schemaname='public' and tablename = any($1::name[]) order by tablename,indexname",
  roles: "select rolname, rolsuper, rolbypassrls, rolcanlogin, rolcreatedb, rolcreaterole from pg_catalog.pg_roles where rolname = any($1::name[]) order by rolname",
  memberships: "select member.rolname as member, parent.rolname as parent from pg_catalog.pg_auth_members m join pg_roles member on member.oid=m.member join pg_roles parent on parent.oid=m.roleid where member.rolname=any($1::name[]) order by member,parent",
  rls: "select n.nspname as schema_name, c.relname as table_name, c.relrowsecurity, c.relforcerowsecurity from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = any($1::name[]) order by c.relname",
  ledger: "select migration_name from public.eazinvoice_migrations order by id",
});

const requiredTables = RENDER_COMPATIBILITY_CONTRACT.tables;
const requiredRoles = RENDER_COMPATIBILITY_CONTRACT.roles;

function requireValue(value, label) { if (!String(value ?? '').trim()) throw new Error(`Missing required deployment compatibility configuration: ${label}`); }
function redactedError(error) { const e = new Error(String(error?.message || 'compatibility verification failed').replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[redacted-database-url]')); e.code = error?.code; return e; }

export async function runCompatibilityVerification({ connect, config, expected = {} } = {}) {
  if (typeof connect !== 'function') throw new Error('Compatibility verifier requires a controlled connection factory.');
  for (const key of ['databaseUrl', 'expectedHost', 'expectedPort', 'expectedDatabase', 'expectedRole']) requireValue(config?.[key], key);
  const metadata = safeDatabaseMetadata(config.databaseUrl);
  if (metadata.host !== config.expectedHost || String(metadata.port) !== String(config.expectedPort) || metadata.database !== config.expectedDatabase) throw new Error('Database target does not match approved Render compatibility target.');
  const client = await connect({ connectionString: config.databaseUrl, ssl: { rejectUnauthorized: true }, statement_timeout: 5000, lock_timeout: 2000, query_timeout: 7000, application_name: 'eazinvoice-render-compatibility-readonly' });
  let began = false;
  try {
    await client.query('begin read only'); began = true;
    await client.query("set local transaction isolation level repeatable read");
    const identity = (await client.query(READ_ONLY_QUERIES.identity)).rows[0];
    if (!identity || identity.database_name !== config.expectedDatabase || identity.role_name !== config.expectedRole) throw new Error('Database connection identity mismatch.');
    if (String(identity.server_version_num || '').slice(0, 2) !== '17') throw new Error('PostgreSQL major version is not 17.');
    const tables = (await client.query(READ_ONLY_QUERIES.tables, [expected.tables || requiredTables])).rows;
    if (tables.length !== (expected.tables || requiredTables).length) throw new Error('Required schema tables are missing.');
    const expectedColumns = expected.columns || RENDER_COMPATIBILITY_CONTRACT.columns;
    const columnTableNames = Object.keys(expectedColumns);
    const columns = (await client.query(READ_ONLY_QUERIES.columns, [columnTableNames])).rows;
    for (const [tableName, names] of Object.entries(expectedColumns)) {
      const actual = new Map(columns.filter(column => column.table_name === tableName).map(column => [column.column_name, column]));
      for (const [name, spec] of Object.entries(names)) {
        const column = actual.get(name);
        if (!column || column.data_type !== spec.type || (column.is_nullable === 'YES') !== spec.nullable) throw new Error(`Required schema column contract failed for ${tableName}.${name}.`);
      }
    }
    const requiredRoleNames = expected.roles || requiredRoles;
    const roles = (await client.query(READ_ONLY_QUERIES.roles, [requiredRoleNames])).rows;
    if (roles.length !== requiredRoleNames.length || roles.some(r => r.rolsuper || r.rolbypassrls || !r.rolcanlogin || r.rolcreatedb || r.rolcreaterole)) throw new Error('Required role boundary is missing or unsafe.');
    const memberships = (await client.query(READ_ONLY_QUERIES.memberships, [requiredRoleNames])).rows;
    if (memberships.length) throw new Error('Restricted verification roles have unexpected memberships.');
    const rlsTables = expected.rlsTables || RENDER_COMPATIBILITY_CONTRACT.rlsTables;
    const rls = (await client.query(READ_ONLY_QUERIES.rls, [rlsTables])).rows;
    if (!rlsTables.length || rlsTables.some(t => !rls.some(r => r.table_name === t && r.relrowsecurity && r.relforcerowsecurity))) throw new Error('Required RLS/FORCE RLS protection is missing.');
    const constraints = (await client.query(READ_ONLY_QUERIES.constraints, [expected.tables || requiredTables])).rows;
    if (!constraints.length) throw new Error('Required constraint inventory is incomplete.');
    const indexes = (await client.query(READ_ONLY_QUERIES.indexes, [expected.tables || requiredTables])).rows;
    if (!indexes.length) throw new Error('Required index inventory is incomplete.');
    const ledger = (await client.query(READ_ONLY_QUERIES.ledger)).rows;
    if (!ledger.length) throw new Error('Migration ledger is unavailable or empty.');
    await client.query('rollback'); began = false;
    return Object.freeze({ pass: true, classification: 'READ_ONLY_COMPATIBLE', identity: { database: identity.database_name, role: identity.role_name, version: identity.server_version_num }, ledgerCount: ledger.length, tableCount: tables.length, constraintCount: constraints.length, indexCount: indexes.length });
  } catch (error) {
    if (began) { try { await client.query('rollback'); } catch { /* preserve original failure */ } }
    throw redactedError(error);
  } finally { await client.end(); }
}

export function buildRenderCompatibilityConfig(env = process.env) {
  return { databaseUrl: env.DATABASE_URL, expectedHost: env.EAZINVOICE_RENDER_EXPECTED_HOST, expectedPort: env.EAZINVOICE_RENDER_EXPECTED_PORT, expectedDatabase: env.EAZINVOICE_RENDER_EXPECTED_DATABASE, expectedRole: env.EAZINVOICE_RENDER_EXPECTED_ROLE };
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/')}`) {
  const config = buildRenderCompatibilityConfig();
  const client = new Client({ connectionString: config.databaseUrl, ssl: { rejectUnauthorized: true }, statement_timeout: 5000, lock_timeout: 2000, query_timeout: 7000, application_name: 'eazinvoice-render-compatibility-readonly' });
  try { const result = await runCompatibilityVerification({ connect: async options => { await client.connect(); return client; }, config }); console.log(JSON.stringify(result)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
