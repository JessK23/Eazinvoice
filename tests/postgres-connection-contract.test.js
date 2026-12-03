import test from "node:test";
import assert from "node:assert/strict";
import { resolveDatabaseEnvironment, validateDatabaseConnectionConfig, validateDatabaseIdentity } from "../apps/api/src/postgres-connection-contract.js";

test("database environment classification is explicit and allowlisted", () => {
  assert.equal(resolveDatabaseEnvironment({ EAZINVOICE_ENVIRONMENT: "local-development" }), "local-development");
  assert.throws(() => resolveDatabaseEnvironment({ EAZINVOICE_ENVIRONMENT: "production" }), /valid explicit/);
  assert.throws(() => resolveDatabaseEnvironment({ NODE_ENV: "local-development" }), /valid explicit/);
  assert.throws(() => resolveDatabaseEnvironment({ EAZINVOICE_ENVIRONMENT: "local-development", EAZINVOICE_ENV: "render-production" }), /Conflicting/);
});

test("production rejects local endpoints and insecure TLS modes", () => {
  assert.throws(() => validateDatabaseConnectionConfig({ name: "DB", environment: "render-production", value: "postgresql://u:p@127.0.0.1/app", requireTls: true }), /local endpoint/);
  assert.throws(() => validateDatabaseConnectionConfig({ name: "DB", environment: "render-production", value: "postgresql://u:p@db.example/app?sslmode=disable", requireTls: true }), /verify-full|insecure TLS/);
});

test("identity requires authenticated and effective roles to agree", () => {
  assert.equal(validateDatabaseIdentity({ session_user: "role", current_user: "role", database_name: "app", server_major: 17 }, "role", { database: "app", majorVersion: 17 }), true);
  assert.throws(() => validateDatabaseIdentity({ session_user: "role", current_user: "other" }, "role"), /identity mismatch/);
});

test("verified TLS requires explicit CA and endpoint identity", () => {
  assert.throws(() => validateDatabaseConnectionConfig({ name: "DB", environment: "render-staging", value: "postgresql://u:p@db.example/app?sslmode=verify-full", expectedHost: "db.example", expectedPort: 5432, expectedDatabase: "app", requireTls: true, tlsMode: "verify-full" }), /TLS CA/);
  assert.throws(() => validateDatabaseConnectionConfig({ name: "DB", environment: "local-development", value: "postgresql://u:p@db.example/app", expectedHost: "other.example" }), /approved endpoint/);
});

test("TLS configuration rejects contradictions, duplicates and non-verify-full Render modes", () => {
  const base = { name: "DB", environment: "render-production", expectedHost: "db.example", expectedPort: 5432, expectedDatabase: "app", requireTls: true, ca: "-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----" };
  assert.throws(() => validateDatabaseConnectionConfig({ ...base, value: "postgresql://u:p@db.example/app?sslmode=disable", tlsMode: "verify-full" }), /conflicting|verify-full|insecure/);
  assert.throws(() => validateDatabaseConnectionConfig({ ...base, value: "postgresql://u:p@db.example/app?sslmode=verify-full&sslmode=verify-full", tlsMode: "verify-full" }), /duplicate/);
  assert.throws(() => validateDatabaseConnectionConfig({ ...base, value: "postgresql://u:p@db.example/app?sslmode=verify-ca", tlsMode: "verify-ca" }), /verify-full/);
  assert.throws(() => validateDatabaseConnectionConfig({ ...base, value: "postgresql://u:p@db.example/app?sslmode=unknown", tlsMode: "unknown" }), /unsupported/);
  assert.equal(validateDatabaseConnectionConfig({ ...base, value: "postgresql://u:p@db.example/app?sslmode=verify-full", tlsMode: "verify-full" }).tlsMode, "verify-full");
});

test("canonical driver connection strings remove TLS query overrides", () => {
  const result = validateDatabaseConnectionConfig({ name: "DB", environment: "local-development", value: "postgresql://u:p@db.example/app?sslmode=verify-full", tlsMode: "verify-full" });
  assert.equal(new URL(result.canonicalConnectionString).search, "");
});
