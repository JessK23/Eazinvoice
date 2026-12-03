import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../scripts/kyc-4b-runtime-acceptance.ps1", import.meta.url), "utf8");

test("launcher generates a unique database name matching its validation rule", () => {
  assert.match(source, /DatabaseName = "eazinvoice_kyc_4b_\$\(\[guid\]::NewGuid\(\)/);
  assert.match(source, /DatabaseName -notmatch '\^eazinvoice_kyc_4b_\[a-z0-9_\]\+\$'/);
});

test("launcher remains plan-only by default and guards execution", () => {
  assert.match(source, /if \(-not \$Execute\)/);
  assert.match(source, /PLAN ONLY/);
  assert.match(source, /KYC_4B_RUNTIME_BOOTSTRAP/);
  assert.match(source, /ShouldProcess/);
});

test("launcher protects databases and owns only dedicated resources", () => {
  for (const name of ["eazinvoice", "eazinvoice_kyc_test", "eazinvoice_kyc_rls_rehearsal"]) assert.match(source, new RegExp(name));
  assert.match(source, /ClusterName -notmatch '\^eazinvoice-kyc-4b-/);
  assert.match(source, /Only resources created by this invocation/);
});
