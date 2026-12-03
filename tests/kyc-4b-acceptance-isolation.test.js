import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createServerAsync } from "../apps/api/src/server.js";

test("KYC-4B acceptance requires explicit PostgreSQL and session dependencies", async () => {
  await assert.rejects(() => createServerAsync({ acceptanceMode: "kyc-4b", persist: false }), /explicit postgresPool/);
  await assert.rejects(() => createServerAsync({ acceptanceMode: "kyc-4b", persist: false, postgresPool: { query() {}, connect() {} } }), /explicit sessionAdapter/);
});

test("KYC-4B acceptance rejects ambient session fallback", async () => {
  const previous = process.env.EAZINVOICE_SESSION_DATABASE_URL;
  process.env.EAZINVOICE_SESSION_DATABASE_URL = "postgres://ambient.invalid/session";
  try { await assert.rejects(() => createServerAsync({ acceptanceMode: "kyc-4b", persist: false, postgresPool: { query() {}, connect() {} }, sessionAdapter: {} }), /forbids ambient/); }
  finally { if (previous === undefined) delete process.env.EAZINVOICE_SESSION_DATABASE_URL; else process.env.EAZINVOICE_SESSION_DATABASE_URL = previous; }
});

test("launcher remains non-mutating and does not claim an executable implementation", () => {
  const source = fs.readFileSync(new URL("../scripts/kyc-4b-runtime-acceptance.ps1", import.meta.url), "utf8");
  assert.match(source, /PLAN ONLY/);
  assert.match(source, /STAGE_1E_RUNTIME_AUTHORIZATION|KYC_4B_RUNTIME_BOOTSTRAP/);
});
