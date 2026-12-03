import test from "node:test";
import assert from "node:assert/strict";
import { createSecureStartupDependencies } from "../apps/api/src/secure-startup.js";

function fakePoolFactory({ failRole } = {}) {
  const instances = [];
  class FakePool {
    constructor(options) {
      this.options = options;
      this.closed = false;
      instances.push(this);
    }
    async query() {
      const role = decodeURIComponent(new URL(this.options.connectionString).username);
      if (role === failRole) throw new Error("synthetic role verification failure");
      return { rows: [{
        session_user: role,
        role_name: role,
        current_user: role,
        database_name: "eazinvoice_dev",
        server_major: 17,
        is_superuser: false,
        bypass_rls: false,
        can_login: true,
        can_inherit: false,
        is_replication: false,
        can_create_db: false,
        can_create_role: false,
        memberships: [],
      }] };
    }
    async connect() { return { query: this.query.bind(this), release() {} }; }
    async end() { this.closed = true; }
  }
  return { PoolImpl: FakePool, instances };
}

const env = {
  EAZINVOICE_ENVIRONMENT: "local-development",
  EAZINVOICE_POSTGRES_EXPECTED_HOST: "127.0.0.1",
  EAZINVOICE_POSTGRES_EXPECTED_PORT: "5432",
  EAZINVOICE_POSTGRES_EXPECTED_DATABASE: "eazinvoice_dev",
  EAZINVOICE_STARTUP_READ_DATABASE_URL: "postgresql://eazinvoice_startup_read:secret@127.0.0.1/eazinvoice_dev",
  EAZINVOICE_TENANT_RUNTIME_DATABASE_URL: "postgresql://eazinvoice_tenant_runtime:secret@127.0.0.1/eazinvoice_dev",
  EAZINVOICE_GLOBAL_STATE_DATABASE_URL: "postgresql://eazinvoice_global_state_service:secret@127.0.0.1/eazinvoice_dev",
};

test("secure startup constructs distinct verified pools from explicit variables", async () => {
  const factory = fakePoolFactory();
  const deps = await createSecureStartupDependencies({ env, PoolImpl: factory.PoolImpl });
  assert.equal(factory.instances.length, 3);
  assert.notEqual(deps.startupReadPool, deps.tenantRuntimePool);
  assert.notEqual(deps.startupReadPool, deps.globalStateService.pool);
  await deps.close();
  assert.equal(factory.instances.every((pool) => pool.closed), true);
});

test("missing explicit pool configuration fails closed without fallback", async () => {
  await assert.rejects(() => createSecureStartupDependencies({ env: { ...env, EAZINVOICE_STARTUP_READ_DATABASE_URL: undefined }, PoolImpl: fakePoolFactory().PoolImpl }), /EAZINVOICE_STARTUP_READ_DATABASE_URL is required/);
});

test("role verification failure closes already-created pools", async () => {
  const factory = fakePoolFactory({ failRole: "eazinvoice_tenant_runtime" });
  await assert.rejects(() => createSecureStartupDependencies({ env, PoolImpl: factory.PoolImpl }), /synthetic role verification failure/);
  assert.equal(factory.instances.every((pool) => pool.closed), true);
});

test("ambient DATABASE_URL remains forbidden", async () => {
  await assert.rejects(() => createSecureStartupDependencies({ env: { ...env, DATABASE_URL: "postgresql://legacy:secret@host/db" }, PoolImpl: fakePoolFactory().PoolImpl }), /Ambient DATABASE_URL/);
});

test("all pool URLs are validated before any pool is constructed", async () => {
  const factory = fakePoolFactory();
  await assert.rejects(() => createSecureStartupDependencies({ env: { ...env, EAZINVOICE_TENANT_RUNTIME_DATABASE_URL: "not-a-url" }, PoolImpl: factory.PoolImpl }), /valid PostgreSQL connection URL/);
  assert.equal(factory.instances.length, 0);
});
