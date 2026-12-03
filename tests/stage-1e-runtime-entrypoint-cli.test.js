import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

test("Stage 1E entrypoint uses Windows-safe direct CLI detection", () => {
  const source = fs.readFileSync("scripts/stage-1e-accounting-runtime-entrypoint.mjs", "utf8");
  assert.match(source, /fileURLToPath\(import\.meta\.url\)/);
  assert.match(source, /path\.resolve\(process\.argv\[1\]\)/);
  assert.doesNotMatch(source, /`file:\/\$\{process\.argv\[1\]/);
});

test("Stage 1E launcher rejects empty or incomplete runtime evidence", () => {
  const source = fs.readFileSync("scripts/stage-1e-accounting-acceptance.ps1", "utf8");
  assert.match(source, /produced no structured evidence/);
  assert.match(source, /ConvertFrom-Json/);
  assert.match(source, /cleanup.*PASS/);
  assert.match(source, /HTTP acceptance/);
  assert.match(source, /PostgreSQL assertions/);
});
