import test from 'node:test';
import assert from 'node:assert/strict';
import { runCompatibilityVerification, buildRenderCompatibilityConfig } from '../scripts/render-app-predeploy.mjs';

const cfg = { databaseUrl: 'postgresql://user:secret@render.example:5432/eazinvoice', expectedHost: 'render.example', expectedPort: '5432', expectedDatabase: 'eazinvoice', expectedRole: 'eazinvoice_startup_read' };
const expected = { tables: ['eazinvoice_migrations'], columns: { eazinvoice_migrations: { migration_name: { type: 'text', nullable: false } } }, roles: ['eazinvoice_startup_read', 'eazinvoice_tenant_runtime', 'eazinvoice_global_state_service'], rlsTables: ['eazinvoice_migrations'] };

function clientFixture({ identity = { database_name: 'eazinvoice', role_name: 'eazinvoice_startup_read', server_version_num: '170011' }, unsafeRole = false, emptyLedger = false } = {}) {
  return { queries: [], async query(sql, args) {
    this.queries.push({ sql, args });
    if (sql.startsWith('begin') || sql.startsWith('set local') || sql === 'rollback') return { rows: [] };
    if (sql.includes('current_database')) return { rows: [identity] };
    if (sql.includes('information_schema.tables')) return { rows: (args?.[0] || ['eazinvoice_migrations']).map(table_name => ({ table_name })) };
    if (sql.includes('information_schema.columns')) return { rows: [{ table_name: 'eazinvoice_migrations', column_name: 'migration_name', data_type: 'text', is_nullable: 'NO' }] };
    if (sql.includes('pg_auth_members')) return { rows: [] };
    if (sql.includes('pg_roles')) return { rows: [{ rolname: 'eazinvoice_startup_read', rolsuper: unsafeRole, rolbypassrls: false, rolcanlogin: true, rolcreatedb: false, rolcreaterole: false }, { rolname: 'eazinvoice_tenant_runtime', rolsuper: false, rolbypassrls: false, rolcanlogin: true, rolcreatedb: false, rolcreaterole: false }, { rolname: 'eazinvoice_global_state_service', rolsuper: false, rolbypassrls: false, rolcanlogin: true, rolcreatedb: false, rolcreaterole: false }] };
    if (sql.includes('relrowsecurity')) return { rows: (args?.[0] || ['eazinvoice_migrations']).map(table_name => ({ table_name, relrowsecurity: true, relforcerowsecurity: true })) };
    if (sql.includes('pg_constraint')) return { rows: [{ table_name: 'eazinvoice_migrations', conname: 'eazinvoice_migrations_pkey', contype: 'p' }] };
    if (sql.includes('pg_indexes')) return { rows: [{ table_name: 'eazinvoice_migrations', indexname: 'eazinvoice_migrations_pkey' }] };
    if (sql.includes('eazinvoice_migrations')) return { rows: emptyLedger ? [] : [{ migration_name: '025_accounting_authority_alignment' }] };
    throw new Error('unexpected query');
  }, async end() { this.ended = true; } };
}

test('compatible read-only verification succeeds without migration invocation', async () => { const c = clientFixture(); const r = await runCompatibilityVerification({ config: cfg, expected, connect: async () => c }); assert.equal(r.pass, true); assert.equal(c.queries.some(x => x.sql.includes('migrate')), false); assert.equal(c.ended, true); });
test('wrong identity fails and rolls back', async () => { const c = clientFixture({ identity: { database_name: 'other', role_name: 'eazinvoice_startup_read', server_version_num: '170011' } }); await assert.rejects(runCompatibilityVerification({ config: cfg, expected, connect: async () => c }), /identity mismatch/); assert.equal(c.ended, true); });
test('unsafe role fails closed', async () => { const c = clientFixture({ unsafeRole: true }); await assert.rejects(runCompatibilityVerification({ config: cfg, expected, connect: async () => c }), /role boundary/); });
test('empty ledger fails closed', async () => { const c = clientFixture({ emptyLedger: true }); await assert.rejects(runCompatibilityVerification({ config: cfg, expected, connect: async () => c }), /ledger/); });
test('missing deployment target configuration fails before connect', async () => { let called = false; await assert.rejects(runCompatibilityVerification({ config: buildRenderCompatibilityConfig({ DATABASE_URL: cfg.databaseUrl }), connect: async () => { called = true; } }), /Missing required/); assert.equal(called, false); });
