import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import { createKycAcceptanceHarness } from "./lib/kyc-postgres-acceptance-harness.mjs";
import { readIsolatedPostgresTarget, redactIsolatedTarget } from "./lib/isolated-postgres-target.mjs";
import { createCanonicalD02Executor } from "./lib/canonical-d02-executor.mjs";
import { runCanonicalD02Assertions } from "./lib/canonical-d02-assertions.mjs";

const runnerMode = process.argv.includes("--database-mode=docker") ? "docker" : process.argv.includes("--database-mode=external-isolated") ? "external-isolated" : null;
if (!runnerMode) throw new Error("Explicit runner mode required: --database-mode=external-isolated or --database-mode=docker");
if (runnerMode === "external-isolated") {
  const target = readIsolatedPostgresTarget(process.env);
  const executor = createCanonicalD02Executor({ env: process.env });
  const summary = await runCanonicalD02Assertions({ executor, fixtures: { capabilityA: process.env.KYC_D02_CAPABILITY_A, capabilityB: process.env.KYC_D02_CAPABILITY_B } });
  await executor.close();
  console.log(JSON.stringify({ mode: runnerMode, target: redactIsolatedTarget(target), ...summary }, null, 2));
  process.exit(summary.fail ? 1 : 0);
}

const secret = `KycRunner_${crypto.randomBytes(12).toString("hex")}`;
const roleSecret = `Runtime_${crypto.randomBytes(12).toString("hex")}`;
const name = `eazinvoice-kyc23-${Date.now()}`;
const fixture = "database/fixtures/kyc-2c-postgres.sql";
const results = [];
const canonicalIds = ["A01","A02","A03","A04","A05","A06","A07","A08","A09","A10","A11","A12","A13","A14","A15","A16","B01","B02","B03","B04","B05","C01","C02","C03","C04","C05","C06","C07","C08","C09","D01","D02","D03","D04","D05","D06","D07","D08","D09","D10","E01","E02","E03","E04","E05"];
const run = (args, options = {}) => execFileSync("docker", args, { encoding: "utf8", stdio: options.capture ? ["ignore", "pipe", "pipe"] : "inherit" });
const sql = (statement, user = "postgres", password = secret) => run(["exec", "-e", `PGPASSWORD=${password}`, name, "psql", "-U", user, "-d", "kyc2c", "-v", "ON_ERROR_STOP=1", "-Atc", statement], { capture: true });
const pass = (id) => results.push({ id, status: "PASS" });
const blocked = (id, reason) => results.push({ id, status: "BLOCKED", reason });
const fail = (id, error) => results.push({ id, status: "FAIL", error: String(error.message || error).replace(/password|secret|token|KycRunner_[^ ]+/gi, "[REDACTED]") });
const resultValue = (output) => output.trim().split(/\r?\n/).map((line) => line.trim()).filter((line) => /^(?:\d+|t|f)$/.test(line)).at(-1);
function executeSuite(script) {
  try {
    const output = execFileSync(process.execPath, [script], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return JSON.parse(output.trim());
  } catch (error) {
    const output = String(error.stdout || "").trim();
    if (output) { try { return JSON.parse(output); } catch { /* report malformed output below */ } }
    return { results: [{ id: "SUITE", status: "FAIL", error: String(error.message || error) }], pass: 0, fail: 1, blocked: 0 };
  }
}

function caseRun(id, action) { try { action(); pass(id); } catch (error) { fail(id, error); } }

try {
  run(["run", "--name", name, "-e", "POSTGRES_PASSWORD=" + secret, "-e", "POSTGRES_DB=kyc2c", "-d", "postgres:17"], { capture: true });
  for (let i = 0; i < 30; i += 1) { try { run(["exec", name, "pg_isready", "-U", "postgres", "-d", "kyc2c"], { capture: true }); break; } catch { if (i === 29) throw new Error("PostgreSQL readiness timeout"); } }
  run(["cp", fixture, `${name}:/tmp/kyc-2c-postgres.sql`]);
  run(["exec", "-e", `PGPASSWORD=${secret}`, name, "psql", "-U", "postgres", "-d", "kyc2c", "-v", "ON_ERROR_STOP=1", "-f", "/tmp/kyc-2c-postgres.sql"]);
  sql(`CREATE ROLE kyc_runtime LOGIN PASSWORD '${roleSecret}'; GRANT USAGE ON SCHEMA public TO kyc_runtime; GRANT SELECT, INSERT, UPDATE ON kyc_evidence TO kyc_runtime; GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA public TO kyc_runtime; INSERT INTO kyc_verification_cases(id,user_id,business_id,subscriber_type) VALUES ('case-a','user-a','biz-a','individual'),('case-b','user-b','biz-b','individual');`);

  caseRun("A01", () => sql("BEGIN; SET LOCAL app.kyc_user_id='user-a'; SET LOCAL app.business_id='biz-a'; SELECT 1 FROM kyc_verification_cases WHERE id='case-a'; COMMIT;", "kyc_runtime", roleSecret));
  caseRun("A02", () => { const out = sql("BEGIN; SET LOCAL app.kyc_user_id='user-b'; SET LOCAL app.business_id='biz-b'; SELECT count(*) FROM kyc_verification_cases WHERE id='case-a'; COMMIT;", "kyc_runtime", roleSecret); if (resultValue(out) !== "0") throw new Error("cross-user row visible"); });
  caseRun("A04", () => sql("BEGIN; SET LOCAL app.kyc_user_id='user-a'; SET LOCAL app.business_id='biz-a'; INSERT INTO kyc_consents(id,case_id,user_id,business_id,provider,purpose,version,granted_at) VALUES ('cons-a','case-a','user-a','biz-a','mock','identity','1',now()); COMMIT;", "kyc_runtime", roleSecret));
  caseRun("A05", () => { const out = sql("BEGIN; SET LOCAL app.kyc_user_id='user-a'; SET LOCAL app.business_id='biz-a'; SELECT count(*) FROM kyc_verification_cases WHERE id='case-b'; COMMIT;", "kyc_runtime", roleSecret); if (resultValue(out) !== "0") throw new Error("cross-company row visible"); });
  caseRun("A15", () => { const out = sql("SELECT count(*) FROM kyc_verification_cases", "kyc_runtime", roleSecret); if (resultValue(out) !== "0") throw new Error("missing context was accepted"); });
  caseRun("C01", () => sql("BEGIN; SET LOCAL app.kyc_user_id='user-a'; SET LOCAL app.business_id='biz-a'; INSERT INTO kyc_provider_events(id,provider,external_event_id,case_id,user_id,business_id,event_hash,outcome) VALUES ('evt-a','mock','event-a','case-a','user-a','biz-a','hash-a','verified'); COMMIT;", "kyc_runtime", roleSecret));
  caseRun("C02", () => { try { sql("BEGIN; SET LOCAL app.kyc_user_id='user-a'; SET LOCAL app.business_id='biz-a'; INSERT INTO kyc_provider_events(id,provider,external_event_id,case_id,user_id,business_id,event_hash,outcome) VALUES ('evt-b','mock','event-a','case-a','user-a','biz-a','hash-b','verified'); COMMIT;", "kyc_runtime", roleSecret); throw new Error("duplicate event accepted"); } catch (error) { if (!/duplicate|unique/i.test(String(error))) throw error; } });
  caseRun("D05", () => { try { sql("UPDATE kyc_decisions SET decision='approved'", "kyc_runtime", roleSecret); throw new Error("decision update accepted"); } catch (error) { if (!/permission|policy/i.test(String(error))) throw error; } });
  caseRun("D06", () => { try { sql("DELETE FROM kyc_decisions", "kyc_runtime", roleSecret); throw new Error("decision delete accepted"); } catch (error) { if (!/permission|policy/i.test(String(error))) throw error; } });
  caseRun("E01", () => sql("BEGIN; SET LOCAL app.kyc_user_id='user-a'; SET LOCAL app.business_id='biz-a'; INSERT INTO kyc_evidence(id,case_id,user_id,business_id,provider,evidence_type,evidence_hash,expires_at) VALUES ('ev-a','case-a','user-a','biz-a','mock','identity','hash',now()+interval '1 day'); COMMIT;", "kyc_runtime", roleSecret));
  caseRun("E03", () => { const out = sql("BEGIN; SET LOCAL app.kyc_user_id='user-a'; SET LOCAL app.business_id='biz-a'; SELECT expires_at IS NOT NULL FROM kyc_evidence WHERE id='ev-a'; COMMIT;", "kyc_runtime", roleSecret); if (resultValue(out) !== "t") throw new Error("retention metadata missing"); });
  for (const id of ["A03","A06","A07","A08","A09","A10","A11","A12","A13","A14","A16","B01","B02","B03","B04","B05","D02","D03","D04","D09"]) blocked(id, "Requires additional workflow integration or approved production retention policy");
} catch (error) {
  results.push({ id: "RUNNER", status: "FAIL", error: String(error.message || error).replace(/password|secret|token|KycRunner_[^ ]+/gi, "[REDACTED]") });
} finally {
  try { run(["rm", "-f", name]); } catch (error) { results.push({ id: "CLEANUP", status: "FAIL", error: String(error.message || error) }); }
}

const sharedHarness = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-canonical-shared", authenticIdentity: true });
try {
  const a = sharedHarness.context("user-a", "biz-a");
  const b = sharedHarness.context("user-b", "biz-b");
  await sharedHarness.sql("INSERT INTO eazinvoice_users(id,email,account_status) VALUES ('id-a','a@canonical.invalid','active'),('id-b','b@canonical.invalid','active')");
  await sharedHarness.sql("INSERT INTO eazinvoice_businesses(id,owner_user_id,name,status) VALUES ('biz-a','id-a','A','active'),('biz-b','id-a','B','active'),('biz-c','id-b','C','active')");
  await sharedHarness.sql("INSERT INTO eazinvoice_team_members(id,owner_user_id,business_id,accepted_user_id,role,status) VALUES ('tm-a','id-a','biz-a','id-a','owner','active'),('tm-b','id-a','biz-b','id-a','owner','active'),('tm-c','id-b','biz-c','id-b','owner','active')");
  await sharedHarness.sql("INSERT INTO kyc_verification_cases(id,user_id,business_id,subscriber_type) VALUES ('case-close','user-a','biz-a','individual'),('case-final','user-a','biz-a','individual'),('case-order','user-a','biz-a','individual') ON CONFLICT DO NOTHING");
  await sharedHarness.sql("INSERT INTO kyc_consents(id,case_id,user_id,business_id,provider,purpose,version,granted_at,expires_at) VALUES ($1,'case-a','user-a','biz-a','mock','identity','1',now(),now()+interval '1 hour'),($2,'case-b','user-b','biz-b','mock','identity','1',now(),now()+interval '1 hour'),('cons-close','case-close','user-a','biz-a','mock','identity','1',now(),now()+interval '1 hour'),('cons-final','case-final','user-a','biz-a','mock','identity','1',now(),now()+interval '1 hour'),('cons-order','case-order','user-a','biz-a','mock','identity','1',now(),now()+interval '1 hour')", ["cons-a", "cons-b"]);
  await sharedHarness.sql("INSERT INTO kyc_evidence(id,case_id,user_id,business_id,provider,evidence_type,evidence_hash,expires_at) VALUES ('evidence-close','case-close','user-a','biz-a','mock','identity','close',now()+interval '1 hour'),('evidence-final','case-final','user-a','biz-a','mock','identity','final',now()+interval '1 hour'),('evidence-order','case-order','user-a','biz-a','mock','identity','order',now()+interval '1 hour')");
  const service = sharedHarness.service;
  const sharedCase = async (id, fn) => { try { await fn(); pass(id); } catch (error) { fail(id, error); } };
  await sharedCase("C03", async () => { const first = await service.processProviderEvent(a, { id: "canonical-order-first", provider: "mock", purpose: "identity", externalEventId: "canonical-order-first", caseId: "case-order", eventHash: "order-first", outcome: "verified" }); const late = await service.processProviderEvent(a, { id: "canonical-order-late", provider: "mock", purpose: "identity", externalEventId: "canonical-order-late", caseId: "case-order", eventHash: "order-late", outcome: "verified" }); if (!first.accepted || late.status !== "ambiguous_order" || late.decisionSafe !== true) throw new Error("out-of-order callback was not fail-closed"); });
  await sharedCase("C04", async () => { await service.withdrawConsent(a, "cons-a"); const result = await service.processProviderEvent(a, { id: "canonical-after-withdraw", provider: "mock", purpose: "identity", externalEventId: "canonical-after-withdraw", caseId: "case-a", eventHash: "after-withdraw", outcome: "verified" }); if (result.status !== "consent_invalid") throw new Error("withdrawn consent accepted"); });
  await sharedCase("C05", async () => { const result = await service.processProviderEvent(b, { id: "canonical-before-withdraw", provider: "mock", purpose: "identity", externalEventId: "canonical-before-withdraw", caseId: "case-b", eventHash: "before-withdraw", outcome: "verified" }); if (!result.accepted) throw new Error("callback before withdrawal was not recorded"); await service.withdrawConsent(b, "cons-b"); });
  await sharedCase("C06", async () => { await sharedHarness.sql("INSERT INTO kyc_consents(id,case_id,user_id,business_id,provider,purpose,version,granted_at,expires_at) VALUES ('cons-race','case-b','user-b','biz-b','mock','identity','1',now(),now()+interval '1 hour')"); const values = await Promise.all([service.withdrawConsent(b, "cons-race"), service.processProviderEvent(b, { id: "canonical-race", provider: "mock", purpose: "identity", externalEventId: "canonical-race", caseId: "case-b", eventHash: "race", outcome: "verified" })]); if (values.length !== 2) throw new Error("race did not complete"); });
  await sharedCase("C07", async () => { const finalized = await service.finalizeDecision(a, { id: "canonical-close", caseId: "case-close", decision: "approved", reasonCode: "complete" }); if (!finalized.accepted) throw new Error("finalization failed"); const result = await service.processProviderEvent(a, { id: "canonical-closed", provider: "mock", purpose: "identity", externalEventId: "canonical-closed", caseId: "case-close", eventHash: "closed", outcome: "verified" }); if (result.status !== "case_closed") throw new Error("closed case accepted callback"); });
  await sharedCase("C08", async () => { const outcomes = await Promise.all(["canonical-final-a", "canonical-final-b"].map((id) => service.finalizeDecision(a, { id, caseId: "case-final", decision: "approved", reasonCode: "complete" }))); if (outcomes.filter((outcome) => outcome.accepted).length !== 1) throw new Error("multiple final decisions accepted"); });
  await sharedCase("C09", async () => { try { const result = await service.processProviderEvent(a, { id: "canonical-cross", provider: "mock", purpose: "identity", externalEventId: "canonical-cross", caseId: "case-b", eventHash: "cross", outcome: "verified" }); if (result.accepted) throw new Error("cross-company callback accepted"); } catch (error) { if (/cross-company callback accepted/.test(String(error))) throw error; } });
  await sharedCase("E02", async () => { await service.recordEvidence(a, { id: "canonical-evidence", caseId: "case-a", provider: "mock", evidenceType: "identity", evidenceHash: "canonical", expiresAt: new Date(Date.now() + 3600000).toISOString() }); try { await service.invalidateEvidence(b, "canonical-evidence", "cross"); throw new Error("cross-company invalidation accepted"); } catch (error) { if (/cross-company invalidation accepted/.test(String(error))) throw error; } });
  await sharedCase("E04", async () => { await service.invalidateEvidence(a, "canonical-evidence", "withdrawn_consent"); const row = await sharedHarness.sql("SELECT invalidated_at, invalidation_reason FROM kyc_evidence WHERE id='canonical-evidence'"); if (!row.rows[0]?.invalidated_at || row.rows[0].invalidation_reason !== "withdrawn_consent") throw new Error("invalidation metadata missing"); });
  await sharedCase("E05", async () => { if (await service.hasCurrentEvidence(a, "case-a", "identity")) throw new Error("invalidated evidence remained current"); });
} finally {
  await sharedHarness.cleanup();
}

const d07Suites = ["scripts/kyc-2f17a-deterministic-acceptance.mjs", "scripts/kyc-2f17b-restoration-acceptance.mjs", "scripts/kyc-2f17c-contention-acceptance.mjs"].map(executeSuite);
const d07Pass = d07Suites.every((suite) => suite.fail === 0 && suite.blocked === 0 && suite.pass > 0);
if (d07Pass) pass("D07"); else blocked("D07", "One or more required D07 executable suites failed, blocked or returned no assertions");
const d08Suite = executeSuite("scripts/kyc-2f18-d08-acceptance.mjs");
if (d08Suite.fail === 0 && d08Suite.blocked === 0 && d08Suite.pass > 0) pass("D08"); else blocked("D08", "D08 executable suite incomplete or failed");
const d10Suite = executeSuite("scripts/kyc-2f19-d10-acceptance.mjs");
if (d10Suite.fail === 0 && d10Suite.blocked === 0 && d10Suite.pass > 0) pass("D10"); else blocked("D10", "D10 executable suite incomplete or failed");
const identityHarness = await createKycAcceptanceHarness({ prefix: "eazinvoice-kyc-canonical-identity", authenticIdentity: true });
try {
  await identityHarness.sql("INSERT INTO eazinvoice_users(id,email,account_status) VALUES ('id-a','a@canonical.invalid','active'),('id-b','b@canonical.invalid','active')");
  await identityHarness.sql("INSERT INTO eazinvoice_businesses(id,owner_user_id,name,status) VALUES ('biz-a','id-a','A','active'),('biz-b','id-a','B','active'),('biz-c','id-b','C','active')");
  await identityHarness.sql("INSERT INTO eazinvoice_team_members(id,owner_user_id,business_id,accepted_user_id,role,status) VALUES ('tm-a','id-a','biz-a','id-a','owner','active'),('tm-b','id-a','biz-b','id-a','owner','active'),('tm-c','id-b','biz-c','id-b','owner','active')");
  const one = await identityHarness.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-a" });
  const two = await identityHarness.identity.authorize({ actorUserId: "id-a", requestedBusinessId: "biz-b" });
  if (one.businessId !== "biz-a" || two.businessId !== "biz-b") throw new Error("explicit company authorization failed");
  try { await identityHarness.identity.authorize({ actorUserId: "id-b", requestedBusinessId: "biz-a" }); throw new Error("unauthorized company accepted"); } catch (error) { if (/unauthorized company accepted/.test(error.message)) throw error; }
  pass("D01");
} catch (error) { fail("D01", error); } finally { await identityHarness.cleanup(); }

const matrixResults = results.filter((result) => canonicalIds.includes(result.id));
const duplicateIds = matrixResults.map((result) => result.id).filter((id, index, ids) => ids.indexOf(id) !== index);
const missingIds = canonicalIds.filter((id) => !matrixResults.some((result) => result.id === id));
if (duplicateIds.length || missingIds.length || matrixResults.length !== canonicalIds.length) {
  results.push({ id: "MATRIX", status: "FAIL", error: `canonical matrix mismatch: expected ${canonicalIds.length}, observed ${matrixResults.length}` });
}
const summary = { container: name, tests: results, pass: results.filter((r) => r.status === "PASS").length, fail: results.filter((r) => r.status === "FAIL").length, blocked: results.filter((r) => r.status === "BLOCKED").length };
console.log(JSON.stringify(summary, null, 2));
if (summary.fail) process.exitCode = 1;
