import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";
import { createKycPersistenceService } from "../apps/api/src/kyc-persistence-service.js";

const results = [];
const check = async (id, fn) => { try { await fn(); results.push({ id, status: "PASS" }); } catch (error) { results.push({ id, status: "FAIL", error: String(error?.message || error).replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]") }); } };
let h;
try {
  h = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-2f16" });
  const { service, runtime, sql, context } = h; const a = context("user-a", "biz-a"); const b = context("user-b", "biz-b");
  await service.recordConsent(a, { id: "f16-cons", caseId: "case-a", provider: "mock", purpose: "identity", version: "1" });
  await service.recordEvidence(a, { id: "f16-ev", caseId: "case-a", provider: "mock", evidenceType: "identity", evidenceHash: "f16", expiresAt: new Date(Date.now() + 3600000).toISOString() });
  await service.finalizeDecision(a, { id: "f16-decision", caseId: "case-a", decision: "approved", reasonCode: "complete" });
  await check("D07 invalidation serializes and preserves history", async () => { await service.invalidateEvidence(a, "f16-ev", "recheck"); const state = await service.getCurrentVerificationState(a, "case-a"); const history = await service.getDecisionHistory(a, "case-a"); if (state.current_verification_state !== "reevaluation_required" || history.length !== 1) throw new Error("serialized state/history mismatch"); });
  await check("D07 cross-company isolation", async () => { if (await service.getCurrentVerificationState(b, "case-a")) throw new Error("cross-company state visible"); });
  await check("D08 rollback after evidence invalidation", async () => { await service.recordEvidence(a, { id: "f16-ev-rollback", caseId: "case-b", provider: "mock", evidenceType: "identity", evidenceHash: "rollback" }); const failing = createKycPersistenceService({ pool: runtime, failureInjector: (point) => { if (point === "after-evidence-invalidation") throw new Error("controlled"); } }); try { await failing.invalidateEvidence(b, "f16-ev-rollback", "rollback"); } catch {} const row = await sql("SELECT invalidated_at FROM kyc_evidence WHERE id='f16-ev-rollback'"); if (row.rows[0].invalidated_at) throw new Error("invalidated evidence survived rollback"); });
  await check("D08 rollback after decision insertion", async () => { await service.recordConsent(b, { id: "f16-cons-b", caseId: "case-b", provider: "mock", purpose: "identity", version: "1" }); const failing = createKycPersistenceService({ pool: runtime, failureInjector: (point) => { if (point === "after-decision-insertion") throw new Error("controlled"); } }); try { await failing.finalizeDecision(b, { id: "f16-failed-decision", caseId: "case-b", decision: "approved", reasonCode: "failure" }); } catch {} const row = await sql("SELECT count(*)::int AS count FROM kyc_decisions WHERE id='f16-failed-decision'"); if (row.rows[0].count !== 0) throw new Error("decision survived rollback"); });
  await check("D10 closed callback cannot reopen case", async () => { const result = await service.processProviderEvent(a, { id: "f16-late", provider: "mock", purpose: "identity", externalEventId: "f16-late", caseId: "case-a", eventHash: "late", outcome: "verified" }); if (result.status !== "case_closed") throw new Error("late callback changed closed case"); });
} catch (error) { results.push({ id: "SETUP", status: "FAIL", error: String(error?.message || error) }); } finally { await h?.cleanup().catch((error) => results.push({ id: "CLEANUP", status: "FAIL", error: String(error?.message || error) })); }
const summary = { results, pass: results.filter((x) => x.status === "PASS").length, fail: results.filter((x) => x.status === "FAIL").length, blocked: ["D07-concurrent-orderings", "D08-all-stages", "D10-complete-matrix"].length };
console.log(JSON.stringify(summary, null, 2));
if (summary.fail) process.exitCode = 1;
