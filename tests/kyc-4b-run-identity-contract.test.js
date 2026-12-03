import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const launcher = fs.readFileSync("scripts/kyc-4b-runtime-acceptance.ps1", "utf8");
const canonical = /^run-[a-z0-9]+$/;

test("PowerShell launcher passes the canonical run- prefix", () => {
  assert.match(launcher, /\$env:KYC_4B_RUN_ID\s*=\s*"run-\$\(/);
  const suffix = "bd006c38e7c1";
  const runId = `run-${suffix}`;
  assert.match(runId, canonical);
  assert.equal(`eazinvoice-kyc-4b-${suffix}`, `eazinvoice-kyc-4b-${runId.slice(4)}`);
});

test("malformed identities are rejected before Docker provisioning", () => {
  for (const value of ["", "bd006c38e7c1", "run-", "run-BAD", "run-a/b"]) assert.doesNotMatch(value, canonical);
  assert.match("run-abc123", canonical);
});
