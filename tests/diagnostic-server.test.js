import assert from "node:assert/strict";
import test from "node:test";
import { createDiagnosticServer, handleDiagnosticRequest } from "../apps/api/src/diagnostic-server.js";

function request(pathname) {
  let status;
  const headers = {};
  let body = "";
  const res = { writeHead(code, values) { status = code; Object.assign(headers, values); }, end(value) { body = value; } };
  handleDiagnosticRequest({ method: "GET", url: pathname }, res);
  return { status, headers, body: JSON.parse(body) };
}

test("diagnostic mode requires explicit selection and rejects production", () => {
  assert.throws(() => createDiagnosticServer({ mode: "", environment: "development" }), /explicit development-only selection/);
  assert.throws(() => createDiagnosticServer({ mode: "diagnostic", environment: "production" }), /forbidden in production/);
});

test("diagnostic server exposes only live and limited readiness endpoints", async () => {
  const server = createDiagnosticServer({ mode: "diagnostic", environment: "development" });
  try {
    const live = request("/health/live");
    assert.equal(live.status, 200);
    assert.equal(live.body.status, "LIVE");
    const ready = request("/health/ready");
    assert.equal(ready.status, 200);
    assert.equal(ready.body.status, "DIAGNOSTIC_READY");
    assert.equal(ready.body.applicationReady, false);
    assert.equal(ready.body.postgresReady, false);
    const tenant = request("/api/invoices");
    assert.equal(tenant.status, 404);
    assert.equal(tenant.body.status, "NOT_FOUND");
  } finally { server.close(); }
});
