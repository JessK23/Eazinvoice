import test from "node:test";
import assert from "node:assert/strict";
import { createCompanyDataPlane } from "../apps/api/src/company-data-plane.js";

function poolDouble() { return { connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) }; }

test("company data plane requires explicit restricted pool and authorization", () => {
  assert.throws(() => createCompanyDataPlane({ authorize: async () => true }), /explicit restricted PostgreSQL pool/i);
  assert.throws(() => createCompanyDataPlane({ pool: poolDouble() }), /authorization resolver/i);
});

test("company data plane requires authenticated company context", async () => {
  const plane = createCompanyDataPlane({ pool: poolDouble(), authorize: async () => true });
  await assert.rejects(() => plane.transaction({ userId: "user-1" }, async () => {}), /explicit company context/i);
  await assert.rejects(() => plane.transaction({ businessId: "biz-1" }, async () => {}), /authenticated actor/i);
});

test("company data plane authorizes before opening a transaction", async () => {
  let connected = false;
  const pool = { connect: async () => { connected = true; return { query: async () => ({ rows: [] }), release() {} }; } };
  const plane = createCompanyDataPlane({ pool, authorize: async () => false });
  await assert.rejects(() => plane.transaction({ userId: "user-1", businessId: "biz-1", permission: "accounting:read" }, async () => {}), /authorization denied/i);
  assert.equal(connected, false);
});
