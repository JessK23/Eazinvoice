import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../scripts/kyc-4b-runtime-acceptance.ps1", import.meta.url), "utf8");

test("R11 launcher declares every required runtime stage", () => {
  for (const stage of ["isolated PostgreSQL 17 target", "restricted roles", "supported migrations", "core identity/business/subscription fixture", "KYC case/consent/evidence fixture", "createServerAsync explicit postgresPool", "__e2e__/session", "eight authenticated POST /subscriptions cases", "authoritative PostgreSQL assertions", "owned cleanup"]) assert.match(source, new RegExp(stage.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("R11 preserves non-mutating default and fail-closed execute guard", () => {
  assert.match(source, /if \(-not \$Execute\)/);
  assert.match(source, /STAGE_1E_RUNTIME_AUTHORIZATION|KYC_4B_RUNTIME_BOOTSTRAP/);
  assert.match(source, /ShouldProcess/);
});
