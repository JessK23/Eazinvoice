import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";

const results = [];
const pass = (id) => results.push({ id, status: "PASS" });
const fail = (id, error) => results.push({ id, status: "FAIL", error: String(error?.message || error).replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]") });
async function check(id, fn) { try { await fn(); pass(id); } catch (error) { fail(id, error); } }

let harness;
try {
  harness = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-2f14" });
  const { service, sql, context } = harness;
  const a = context("user-a", "biz-a");
  const b = context("user-b", "biz-b");

  await check("V01 initial current state", async () => {
    const row = await service.getCurrentVerificationState(a, "case-a");
    if (row.current_verification_state !== "not_started") throw new Error("unexpected initial state");
  });
  await check("V02 approval persists verified state", async () => {
    await service.recordConsent(a, { id: "cons-2f14", caseId: "case-a", provider: "mock", purpose: "identity", version: "1" });
    await service.recordEvidence(a, { id: "ev-2f14", caseId: "case-a", provider: "mock", evidenceType: "identity", evidenceHash: "hash-2f14", expiresAt: new Date(Date.now() + 3600000).toISOString() });
    const result = await service.finalizeDecision(a, { id: "decision-2f14", caseId: "case-a", decision: "approved", reasonCode: "verified" });
    if (!result.accepted) throw new Error(`approval not accepted: ${result.status}`);
    const row = await sql("SELECT current_verification_state, current_decision_id FROM kyc_verification_cases WHERE id='case-a'");
    if (row.rows[0].current_verification_state !== "verified" || row.rows[0].current_decision_id !== "decision-2f14") throw new Error("verified projection not persisted");
  });
  await check("V03 history remains after invalidation", async () => {
    await service.invalidateEvidence(a, "ev-2f14", "evidence_withdrawn");
    const state = await service.getCurrentVerificationState(a, "case-a");
    const history = await service.getDecisionHistory(a, "case-a");
    if (state.current_verification_state !== "reevaluation_required") throw new Error("reevaluation state missing");
    if (history.length !== 1 || history[0].id !== "decision-2f14") throw new Error("historical approval missing");
  });
  await check("V04 unauthorized invalidation denied", async () => {
    try { await service.invalidateEvidence(b, "ev-2f14", "cross_company"); throw new Error("cross-company invalidation accepted"); } catch (error) { if (/cross-company invalidation accepted/.test(error.message)) throw error; }
  });
  await check("V05 restoration requires new evidence", async () => {
    const denied = await service.restoreVerified(a, { caseId: "case-a", decisionId: "restore-old", reasonCode: "reuse_old" });
    if (denied.accepted || denied.status !== "evidence_invalid") throw new Error("restoration reused invalid evidence");
    await service.recordEvidence(a, { id: "ev-2f14-new", caseId: "case-a", provider: "mock", evidenceType: "identity", evidenceHash: "hash-2f14-new", expiresAt: new Date(Date.now() + 3600000).toISOString() });
    const restored = await service.restoreVerified(a, { caseId: "case-a", decisionId: "decision-2f14-restore", reasonCode: "revalidated", supersedesId: "decision-2f14" });
    if (!restored.accepted) throw new Error(`restoration not accepted: ${restored.status}`);
    const row = await sql("SELECT current_verification_state, current_decision_id FROM kyc_verification_cases WHERE id='case-a'");
    if (row.rows[0].current_verification_state !== "verified" || row.rows[0].current_decision_id !== "decision-2f14-restore") throw new Error("restored projection incorrect");
  });
  await check("V06 company isolation", async () => {
    if (await service.getCurrentVerificationState(b, "case-a")) throw new Error("Company B saw Company A state");
    const row = await service.getCurrentVerificationState(b, "case-b");
    if (row.current_verification_state !== "not_started") throw new Error("Company B state changed");
  });
  await check("V07 rollback removes current-state changes", async () => {
    const failing = (await import("../apps/api/src/kyc-persistence-service.js")).createKycPersistenceService({ pool: harness.runtime, failureInjector: (point) => { if (point === "after-provider-event") throw new Error("controlled"); } });
    try { await failing.processProviderEvent(a, { id: "evt-2f14-rollback", provider: "mock", purpose: "identity", externalEventId: "ext-2f14-rollback", caseId: "case-a", eventHash: "rollback", outcome: "verified" }); } catch {}
    const row = await sql("SELECT count(*)::int AS count FROM kyc_provider_events WHERE external_event_id='ext-2f14-rollback'");
    if (row.rows[0].count !== 0) throw new Error("rollback left provider event");
  });
} catch (error) {
  results.push({ id: "SETUP", status: "FAIL", error: String(error?.message || error).replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]") });
} finally {
  await harness?.cleanup().catch((error) => results.push({ id: "CLEANUP", status: "FAIL", error: String(error.message || error) }));
}

const summary = { results, pass: results.filter((x) => x.status === "PASS").length, fail: results.filter((x) => x.status === "FAIL").length, blocked: 0 };
console.log(JSON.stringify(summary, null, 2));
if (summary.fail) process.exitCode = 1;
