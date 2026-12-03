import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../scripts/kyc-4b-runtime-acceptance.ps1", import.meta.url), "utf8");

test("KYC-4B launcher is plan-only by default and protects existing databases", () => {
  assert.match(source, /if \(-not \$Execute\)/);
  assert.match(source, /eazinvoice_kyc_test/);
  assert.match(source, /eazinvoice_kyc_rls_rehearsal/);
  assert.match(source, /ShouldProcess/);
});

test("KYC-4B launcher owns dedicated resources and keeps providers disabled", () => {
  assert.match(source, /eazinvoice-kyc-4b-/);
  assert.match(source, /eazinvoice_kyc_4b_/);
  assert.match(source, /eazinvoice_tenant_runtime/);
  assert.match(source, /eazinvoice_tenant_broker/);
  assert.match(source, /Disabled; synthetic fixtures only/);
});

test("KYC-4B launcher binds execution to the reviewed Node entrypoint", () => {
  assert.match(source, /kyc-4b-runtime-entrypoint\.mjs/);
  assert.match(source, /Get-Command node/);
});
