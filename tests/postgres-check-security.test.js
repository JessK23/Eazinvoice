import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { safeDatabaseMetadata } from "../scripts/postgres-check-helpers.mjs";

test("database metadata redacts credentials and query parameters for postgres URLs", () => {
  for (const scheme of ["postgres", "postgresql"]) {
    const metadata = safeDatabaseMetadata(`${scheme}://dbuser:super-secret@localhost:5432/eazinvoice_migration_sandbox?sslmode=require&token=secret`);
    assert.deepEqual(metadata, {
      host: "localhost",
      port: "5432",
      database: "eazinvoice_migration_sandbox",
      scheme,
    });
    assert.equal(JSON.stringify(metadata).includes("super-secret"), false);
    assert.equal(JSON.stringify(metadata).includes("token"), false);
  }
});

test("migration checker uses the accounting authority migration as its default minimum", () => {
  const source = readFileSync(new URL("../scripts/postgres-check.mjs", import.meta.url), "utf8");
  assert.match(source, /REQUIRED_SCHEMA_MIGRATION_DEFAULT\s*=\s*["']025_accounting_authority_alignment["']/);
  assert.doesNotMatch(source, /maskDatabaseUrl\s*\(/);
  assert.match(source, /databaseMetadata\.database/);
});
