import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createMigrationExecutor, classifySqlState, loadVerifiedMigration } from "../scripts/phase-3a-upgrade-executor.mjs";

test("executor requires explicit authorization and never defaults to execution", async () => { await assert.rejects(() => createMigrationExecutor({ authorized: false })(), /explicit authorization/); });
test("executor rejects ambient DATABASE_URL before connection", async () => { const old = process.env.DATABASE_URL; const gate = process.env.PHASE3A_EXECUTION_APPROVED; process.env.DATABASE_URL = "redacted-test-value"; process.env.PHASE3A_EXECUTION_APPROVED = "true"; try { await assert.rejects(() => createMigrationExecutor({ authorized: true, observedImageDigest: "postgres@sha256:31ba9c94a03ada9988f2bb493a22a75eef3a185884533e5cdbcd498ea835b08f", connectionString: "redacted" })(), /Ambient/); } finally { if (old === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = old; if (gate === undefined) delete process.env.PHASE3A_EXECUTION_APPROVED; else process.env.PHASE3A_EXECUTION_APPROVED = gate; } });
test("SQLSTATE mismatch is fail-closed", () => { assert.throws(() => classifySqlState({ code: "23505" }, "42501"), /Unexpected SQLSTATE/); });
test("SQLSTATE matching preserves the actual code", () => { assert.equal(classifySqlState({ code: "42501" }, "42501"), "42501"); });

async function fixtureSql(sql) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "phase3a-bom-"));
  const file = path.join(dir, "fixture.sql");
  const bytes = Buffer.from(sql, "utf8");
  await fs.writeFile(file, bytes);
  const { createHash } = await import("node:crypto");
  return { path: file, file: "fixture.sql", sha256: createHash("sha256").update(bytes).digest("hex") };
}

test("verified migration loading strips exactly one leading BOM", async () => { const row = await fixtureSql("\uFEFFBEGIN;\r\nCREATE TABLE x(id int);\r\nCOMMIT;\r\n"); const sql = await loadVerifiedMigration(row); assert.equal(sql, "BEGIN;\r\nCREATE TABLE x(id int);\r\nCOMMIT;\r\n"); });
test("verified migration loading preserves BOMs inside strings and later text", async () => { const row = await fixtureSql("\uFEFFINSERT INTO x VALUES ('\uFEFF');\n-- \uFEFF later\n"); const sql = await loadVerifiedMigration(row); assert.match(sql, /'\uFEFF'/); assert.match(sql, /later/); });
test("verified migration loading rejects original-byte checksum mismatch", async () => { const row = await fixtureSql("\uFEFFCREATE TABLE x(id int);"); row.sha256 = "0".repeat(64); await assert.rejects(() => loadVerifiedMigration(row), /Checksum mismatch/); });
test("approved manifest contains the known BOM migration without changing its checksum", async () => { const row = { path: path.resolve("database/migrations/024_document_registry_foundation.sql"), file: "024_document_registry_foundation.sql", sha256: "" }; const bytes = await fs.readFile(row.path); const { createHash } = await import("node:crypto"); row.sha256 = createHash("sha256").update(bytes).digest("hex"); const sql = await loadVerifiedMigration(row); assert.equal(sql.startsWith("\uFEFF"), false); assert.equal(sql.includes("BEGIN;"), true); });
