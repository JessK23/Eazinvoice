import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync("scripts/kyc-4b-runtime-acceptance.ps1", "utf8");
const entrypoint = fs.readFileSync("scripts/kyc-4b-runtime-entrypoint.mjs", "utf8");

test("launcher keeps plan-only default and guarded Node execution", () => {
  assert.match(source, /if \(-not \$Execute\)/);
  assert.match(source, /KYC_4B_RUNTIME_BOOTSTRAP/);
  assert.match(source, /kyc-4b-runtime-entrypoint\.mjs/);
  assert.match(source, /LASTEXITCODE/);
});

test("Node entrypoint rejects implicit runtime bootstrap", () => {
  assert.match(entrypoint, /requires an explicit KYC_4B_RUNTIME_BOOTSTRAP/);
  assert.match(entrypoint, /export async function runKyc4bRuntimeFromBootstrap/);
});
