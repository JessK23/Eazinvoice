import http from "node:http";

const DIAGNOSTIC_MODE = "diagnostic";

function assertDiagnosticSelection({ mode = "", environment = process.env.NODE_ENV || "development" } = {}) {
  if (String(environment).trim().toLowerCase() === "production") {
    throw new Error("Diagnostic HTTP mode is forbidden in production.");
  }
  if (String(mode).trim().toLowerCase() !== DIAGNOSTIC_MODE) {
    throw new Error("Diagnostic HTTP mode requires explicit development-only selection.");
  }
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(payload) });
  res.end(payload);
}

export function handleDiagnosticRequest(req, res, { version = "diagnostic-only" } = {}) {
    const pathname = new URL(req.url || "/", "http://diagnostic.local").pathname;
    if (req.method === "GET" && pathname === "/health/live") {
      return json(res, 200, { status: "LIVE", mode: DIAGNOSTIC_MODE });
    }
    if (req.method === "GET" && pathname === "/health/ready") {
      return json(res, 200, {
        status: "DIAGNOSTIC_READY",
        mode: DIAGNOSTIC_MODE,
        applicationReady: false,
        postgresReady: false,
        tenantOperations: "UNAVAILABLE",
        version,
      });
    }
    return json(res, 404, { status: "NOT_FOUND" });
}

export function createDiagnosticServer({ mode, environment, version = "diagnostic-only" } = {}) {
  assertDiagnosticSelection({ mode, environment });
  const server = http.createServer((req, res) => {
    handleDiagnosticRequest(req, res, { version });
  });
  return server;
}

export { DIAGNOSTIC_MODE, assertDiagnosticSelection };
