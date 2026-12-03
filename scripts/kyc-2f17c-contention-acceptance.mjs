import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";
import { createKycPersistenceService } from "../apps/api/src/kyc-persistence-service.js";

const results = [];
const pass = (id) => results.push({ id, status: "PASS" });
const fail = (id, error) => results.push({ id, status: "FAIL", error: String(error?.message || error).replace(/password|secret|token|Kyc\w+_[^\s]+/gi, "[REDACTED]") });
let h;
try {
  h = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-2f17c" });
  const { service, runtime, sql, context } = h; const a = context("user-a", "biz-a"); const b = context("user-b", "biz-b");
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const prefix = `cont-${attempt}`; const caseId = `contention-${attempt}`;
    await service.createCase(a, { id: caseId, subscriberType: "individual" });
    await service.recordConsent(a, { id: `${prefix}-cons`, caseId, provider: "mock", purpose: "identity", version: "1" });
    await service.recordEvidence(a, { id: `${prefix}-old`, caseId, provider: "mock", evidenceType: "identity", evidenceHash: `${prefix}-old` });
    await service.finalizeDecision(a, { id: `${prefix}-old-decision`, caseId, decision: "approved", reasonCode: "initial" });
    await service.invalidateEvidence(a, `${prefix}-old`, "re-evaluate");
    await service.recordEvidence(a, { id: `${prefix}-replacement`, caseId, provider: "mock", evidenceType: "identity", evidenceHash: `${prefix}-replacement` });
    let ready = 0; let release; let resolveReady; const start = new Promise((resolve) => { release = resolve; }); const bothReady = new Promise((resolve) => { resolveReady = resolve; });
    const checkpoint = async (point) => { if (point !== "transaction-ready") return; ready += 1; if (ready === 2) resolveReady(); await start; };
    const restoreService = createKycPersistenceService({ pool: runtime, testCheckpoint: checkpoint }); const invalidateService = createKycPersistenceService({ pool: runtime, testCheckpoint: checkpoint });
    const restore = restoreService.restoreVerified(a, { caseId, decisionId: `${prefix}-restore`, reasonCode: "restored" });
    const invalidate = invalidateService.invalidateEvidence(a, `${prefix}-replacement`, "concurrent_invalidation");
    await Promise.race([bothReady, new Promise((_, reject) => setTimeout(() => reject(new Error("start barrier timeout")), 5000))]); release();
    const outcomes = await Promise.allSettled([restore, invalidate]);
    const persisted = await sql("SELECT current_verification_state, current_decision_id FROM kyc_verification_cases WHERE id=$1", [caseId]);
    const evidence = await sql("SELECT invalidated_at FROM kyc_evidence WHERE id=$1", [`${prefix}-replacement`]);
    const history = await sql("SELECT count(*)::int AS count FROM kyc_decisions WHERE case_id=$1", [caseId]);
    if (outcomes.every((entry) => entry.status === "rejected")) throw new Error(`attempt ${attempt} both operations failed`);
    if (persisted.rows[0].current_verification_state === "verified") throw new Error(`attempt ${attempt} invalidated evidence supports VERIFIED`);
    if (!evidence.rows[0].invalidated_at) throw new Error(`attempt ${attempt} replacement evidence was not invalidated`);
    if (!["old-decision", "restore"].some((suffix) => persisted.rows[0].current_decision_id?.endsWith(suffix))) throw new Error(`attempt ${attempt} current decision pointer invalid`);
    if (history.rows[0].count < 1) throw new Error(`attempt ${attempt} historical decision missing`);
    pass(`D07 uncontrolled contention attempt ${attempt}`);
  }
  const companyBState = await service.getCurrentVerificationState(b, "case-b");
  if (!companyBState || companyBState.current_verification_state !== "not_started") throw new Error("Company B state changed");
  pass("D07 Company B unaffected");
} catch (error) { fail("D07 contention suite", error); } finally { await h?.cleanup().catch((error) => fail("cleanup", error)); }
const summary = { results, pass: results.filter((x) => x.status === "PASS").length, fail: results.filter((x) => x.status === "FAIL").length, blocked: 0 };
console.log(JSON.stringify(summary, null, 2));
if (summary.fail) process.exitCode = 1;
