export const PHASE_6A_CASES = Object.freeze([
  "tenant.company-isolation",
  "tenant.active-membership",
  "tenant.suspended-membership-denial",
  "tenant.platform-admin-denial",
  "roles.runtime-least-privilege",
  "roles.broker-can-issue-runtime-cannot",
  "rls.force-isolation",
  "capability.issue-expiry-and-company-binding",
  "capability.invalid-operation-denial",
  "transaction.context-cleanup",
  "transaction.pool-reuse",
  "invoice.company-scope",
  "payment.company-scope",
  "allocation.concurrent-overallocation",
  "refund.concurrent-overrefund",
  "idempotency.duplicate-payment",
  "idempotency.duplicate-allocation",
  "idempotency.duplicate-reversal",
  "idempotency.duplicate-refund",
  "rollback.journal-failure",
  "rollback.financial-event-failure",
  "accounting.invoice-balance-consistency",
  "accounting.journal-balance-consistency",
  "accounting.cross-company-journal-denial",
]);

export function requireExplicitDisposableTarget(config = {}) {
  const required = ["host", "port", "database", "runtimeRole", "brokerRole", "dataDirectory", "runId"];
  const missing = required.filter((key) => !String(config[key] || "").trim());
  if (missing.length) throw new Error(`Disposable PostgreSQL target is incomplete: ${missing.join(", ")}`);
  if (String(config.host) !== "127.0.0.1") throw new Error("Acceptance target must bind to localhost.");
  if (Number(config.port) === 5432 || Number(config.port) === 55441) throw new Error("Protected PostgreSQL ports are not permitted.");
  if (String(config.database).toLowerCase() === "postgres") throw new Error("The default postgres database is not an acceptance target.");
  if (String(config.connectionString || "").trim()) throw new Error("Ambient connection strings are not accepted by the acceptance contract.");
  return Object.freeze({ ...config, port: Number(config.port) });
}

export function acceptancePlan() {
  return PHASE_6A_CASES.map((id) => ({ id, status: "NOT RUN", evidence: null }));
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll("\\", "/")}`) {
  console.log(JSON.stringify({ phase: "6A", cases: PHASE_6A_CASES, execution: "NOT AUTHORIZED" }, null, 2));
}
