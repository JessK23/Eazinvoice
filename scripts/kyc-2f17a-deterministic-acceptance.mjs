import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";
import { createKycPersistenceService } from "../apps/api/src/kyc-persistence-service.js";

const results = [];
const check = async (id, fn) => { try { await fn(); results.push({ id, status: "PASS" }); } catch (error) { results.push({ id, status: "FAIL", error: String(error?.message || error).replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]") }); } };
let h;
try {
  let releaseFinalization; let resolveFinalizationReady; let finalizationReady;
  const finalizationGate = new Promise((resolve) => { releaseFinalization = resolve; });
  finalizationReady = new Promise((resolve) => { resolveFinalizationReady = resolve; });
  h = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-2f17a" });
  const { service, runtime, sql, context } = h; const a = context("user-a", "biz-a"); const b = context("user-b", "biz-b");
  const waitFinalization = createKycPersistenceService({ pool: runtime, testCheckpoint: async (point) => { if (point === "before-finalization-lock") { resolveFinalizationReady(); await finalizationGate; } } });
  await service.recordConsent(a, { id: "f17a-cons-a", caseId: "case-a", provider: "mock", purpose: "identity", version: "1" });
  await service.recordEvidence(a, { id: "f17a-ev-a", caseId: "case-a", provider: "mock", evidenceType: "identity", evidenceHash: "a", expiresAt: new Date(Date.now() + 3600000).toISOString() });
  await check("D07 invalidation commits before finalization", async () => { const finalizing = waitFinalization.finalizeDecision(a, { id: "f17a-decision-a", caseId: "case-a", decision: "approved", reasonCode: "race" }); await finalizationReady; await service.invalidateEvidence(a, "f17a-ev-a", "invalidated_first"); releaseFinalization(); const outcome = await finalizing; if (outcome.accepted) throw new Error("finalization approved invalid evidence"); const state = await service.getCurrentVerificationState(a, "case-a"); if (state.current_verification_state === "verified") throw new Error("invalid evidence remained eligible"); });

  let releaseInvalidation; let resolveInvalidationReady; let invalidationReady;
  const invalidationGate = new Promise((resolve) => { releaseInvalidation = resolve; });
  invalidationReady = new Promise((resolve) => { resolveInvalidationReady = resolve; });
  const waitInvalidation = createKycPersistenceService({ pool: runtime, testCheckpoint: async (point) => { if (point === "before-invalidation-lock") { resolveInvalidationReady(); await invalidationGate; } } });
  await service.recordConsent(b, { id: "f17a-cons-b", caseId: "case-b", provider: "mock", purpose: "identity", version: "1" });
  await service.recordEvidence(b, { id: "f17a-ev-b", caseId: "case-b", provider: "mock", evidenceType: "identity", evidenceHash: "b", expiresAt: new Date(Date.now() + 3600000).toISOString() });
  await check("D07 finalization commits before invalidation", async () => { const invalidating = waitInvalidation.invalidateEvidence(b, "f17a-ev-b", "invalidated_after"); await invalidationReady; const outcome = await service.finalizeDecision(b, { id: "f17a-decision-b", caseId: "case-b", decision: "approved", reasonCode: "race" }); if (!outcome.accepted) throw new Error(`finalization failed: ${outcome.status}`); releaseInvalidation(); await invalidating; const row = await sql("SELECT current_verification_state FROM kyc_verification_cases WHERE id='case-b'"); if (row.rows[0].current_verification_state !== "reevaluation_required") throw new Error("post-approval invalidation did not re-evaluate"); });
  await check("D07 company B/A isolation", async () => { if (await service.getCurrentVerificationState(a, "case-b")) throw new Error("Company A saw Company B state"); });
} catch (error) { results.push({ id: "SETUP", status: "FAIL", error: String(error?.message || error) }); } finally { await h?.cleanup().catch((error) => results.push({ id: "CLEANUP", status: "FAIL", error: String(error?.message || error) })); }
const summary = { results, pass: results.filter((x) => x.status === "PASS").length, fail: results.filter((x) => x.status === "FAIL").length, blocked: 0 };
console.log(JSON.stringify(summary, null, 2));
if (summary.fail) process.exitCode = 1;
