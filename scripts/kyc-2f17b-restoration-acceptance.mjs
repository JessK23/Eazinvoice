import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";
import { createKycPersistenceService } from "../apps/api/src/kyc-persistence-service.js";

const results = [];
const check = async (id, fn) => { try { await fn(); results.push({ id, status: "PASS" }); } catch (error) { results.push({ id, status: "FAIL", error: String(error?.message || error).replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]") }); } };
let h;
try {
  h = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-2f17b" });
  const { service, runtime, sql, context } = h; const a = context("user-a", "biz-a"); const b = context("user-b", "biz-b");
  const prepare = async (caseId, prefix) => { await service.createCase(a, { id: caseId, subscriberType: "individual" }); await service.recordConsent(a, { id: `${prefix}-cons`, caseId, provider: "mock", purpose: "identity", version: "1" }); await service.recordEvidence(a, { id: `${prefix}-old`, caseId, provider: "mock", evidenceType: "identity", evidenceHash: `${prefix}-old` }); await service.finalizeDecision(a, { id: `${prefix}-old-decision`, caseId, decision: "approved", reasonCode: "initial" }); await service.invalidateEvidence(a, `${prefix}-old`, "re-evaluate"); await service.recordEvidence(a, { id: `${prefix}-replacement`, caseId, provider: "mock", evidenceType: "identity", evidenceHash: `${prefix}-replacement` }); };
  await prepare("race-a", "race-a");
  let releaseRestore; let restoreReady; let resolveRestore;
  const restoreGate = new Promise((resolve) => { releaseRestore = resolve; }); restoreReady = new Promise((resolve) => { resolveRestore = resolve; });
  const pausedRestore = createKycPersistenceService({ pool: runtime, testCheckpoint: async (point) => { if (point === "before-restoration-lock") { resolveRestore(); await restoreGate; } } });
  await check("D07 invalidation wins restoration race", async () => { const restoring = pausedRestore.restoreVerified(a, { caseId: "race-a", decisionId: "race-a-restore", reasonCode: "restored" }); await restoreReady; await service.invalidateEvidence(a, "race-a-replacement", "replacement_invalidated"); releaseRestore(); const outcome = await restoring; if (outcome.accepted || outcome.status !== "evidence_invalid") throw new Error("restoration accepted invalidated replacement"); const row = await sql("SELECT current_verification_state FROM kyc_verification_cases WHERE id='race-a'"); if (row.rows[0].current_verification_state !== "reevaluation_required") throw new Error("case left reevaluation state"); });

  await prepare("race-b", "race-b");
  let releaseInvalidation; let invalidationReady; let resolveInvalidation;
  const invalidationGate = new Promise((resolve) => { releaseInvalidation = resolve; }); invalidationReady = new Promise((resolve) => { resolveInvalidation = resolve; });
  const pausedInvalidation = createKycPersistenceService({ pool: runtime, testCheckpoint: async (point) => { if (point === "before-invalidation-lock") { resolveInvalidation(); await invalidationGate; } } });
  await check("D07 restoration wins invalidation race", async () => { const invalidating = pausedInvalidation.invalidateEvidence(a, "race-b-replacement", "replacement_invalidated"); await invalidationReady; const outcome = await service.restoreVerified(a, { caseId: "race-b", decisionId: "race-b-restore", reasonCode: "restored" }); if (!outcome.accepted) throw new Error(`restoration failed: ${outcome.status}`); releaseInvalidation(); await invalidating; const row = await sql("SELECT current_verification_state, current_decision_id FROM kyc_verification_cases WHERE id='race-b'"); if (row.rows[0].current_verification_state !== "reevaluation_required" || row.rows[0].current_decision_id !== "race-b-restore") throw new Error("post-restoration invalidation state incorrect"); const history = await sql("SELECT count(*)::int AS count FROM kyc_decisions WHERE case_id='race-b'"); if (history.rows[0].count !== 2) throw new Error("immutable decision history incomplete"); });
  await check("D07 company B unaffected", async () => { const row = await service.getCurrentVerificationState(b, "case-b"); if (!row || row.current_verification_state !== "not_started") throw new Error("Company B changed"); });
} catch (error) { results.push({ id: "SETUP", status: "FAIL", error: String(error?.message || error) }); } finally { await h?.cleanup().catch((error) => results.push({ id: "CLEANUP", status: "FAIL", error: String(error?.message || error) })); }
const summary = { results, pass: results.filter((x) => x.status === "PASS").length, fail: results.filter((x) => x.status === "FAIL").length, blocked: 0 };
console.log(JSON.stringify(summary, null, 2));
if (summary.fail) process.exitCode = 1;
