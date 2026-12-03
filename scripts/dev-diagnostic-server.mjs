import { createDiagnosticServer } from "../apps/api/src/diagnostic-server.js";

if (String(process.env.EAZINVOICE_DIAGNOSTIC_MODE || "").trim().toLowerCase() !== "true") {
  throw new Error("Set EAZINVOICE_DIAGNOSTIC_MODE=true to explicitly select the diagnostic server.");
}

const port = Number(process.env.PORT || 3001);
const server = createDiagnosticServer({ mode: "diagnostic", environment: process.env.EAZINVOICE_ENV || process.env.NODE_ENV });
server.listen(port, "127.0.0.1", () => {
  console.log(`Eazinvoice diagnostic server listening on http://127.0.0.1:${port}`);
});
