import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import { Pool } from "pg";
import { createKycPersistenceService } from "../apps/api/src/kyc-persistence-service.js";

const name = `eazinvoice-kyc2d1-${Date.now()}`;
const password = `Kyc2d_${crypto.randomBytes(12).toString("hex")}`;
const rolePassword = `Runtime_${crypto.randomBytes(12).toString("hex")}`;
const port = 55400 + Math.floor(Math.random() * 500);
const results = [];
const docker = (args) => execFileSync("docker", args, { encoding: "utf8", stdio: "pipe" });
const pass = (id) => results.push({ id, status: "PASS" });
const fail = (id, error) => results.push({ id, status: "FAIL", error: String(error.message || error).replace(/password|secret|token|Kyc\w+_[^ ]+/gi, "[REDACTED]") });
const blocked = (id, reason) => results.push({ id, status: "BLOCKED", reason });
let admin; let runtime;

async function waitReady() { for (let i = 0; i < 30; i += 1) { try { await admin.query("SELECT 1"); return; } catch { await new Promise((resolve) => setTimeout(resolve, 500)); } } throw new Error("PostgreSQL readiness timeout"); }
async function test(id, fn) { try { await fn(); pass(id); } catch (error) { fail(id, error); } }

try {
  docker(["run", "--name", name, "-p", `127.0.0.1:${port}:5432`, "-e", `POSTGRES_PASSWORD=${password}`, "-e", "POSTGRES_DB=kyc2c", "-d", "postgres:17"]);
  admin = new Pool({ host: "127.0.0.1", port, database: "kyc2c", user: "postgres", password });
  await waitReady();
  docker(["cp", "database/fixtures/kyc-2c-postgres.sql", `${name}:/tmp/kyc.sql`]);
  docker(["exec", "-e", `PGPASSWORD=${password}`, name, "psql", "-U", "postgres", "-d", "kyc2c", "-v", "ON_ERROR_STOP=1", "-f", "/tmp/kyc.sql"]);
  await admin.query(`CREATE ROLE kyc_runtime LOGIN PASSWORD '${rolePassword}'; GRANT USAGE ON SCHEMA public TO kyc_runtime; GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA public TO kyc_runtime; GRANT UPDATE ON kyc_consents TO kyc_runtime; INSERT INTO kyc_verification_cases(id,user_id,business_id,subscriber_type) VALUES ('seed-a','user-a','biz-a','individual'),('seed-b','user-b','biz-b','individual')`);
  runtime = new Pool({ host: "127.0.0.1", port, database: "kyc2c", user: "kyc_runtime", password: rolePassword });
  const service = createKycPersistenceService({ pool: runtime, now: () => "2026-01-01T00:00:00.000Z" });
  const a = { source: "server-authorized", userId: "user-a", businessId: "biz-a" };
  await test("S01 case creation", async () => { const row = await service.createCase(a, { id: "case-a", subscriberType: "individual" }); if (row.id !== "case-a") throw new Error("case not created"); });
  await test("S02 authorized retrieval", async () => { if (!(await service.getCase(a, "case-a"))) throw new Error("case not retrieved"); });
  await test("S03 cross-user retrieval denied", async () => { if (await service.getCase({ source: "server-authorized", userId: "user-b", businessId: "biz-b" }, "case-a")) throw new Error("cross-user case visible"); });
  await test("S04 consent insertion", async () => { await service.recordConsent(a, { id: "cons-a", caseId: "case-a", provider: "mock", purpose: "identity", version: "1" }); });
  await test("S05 consent withdrawal", async () => { await service.withdrawConsent(a, "cons-a"); });
  await test("S06 provider event insertion", async () => { const result = await service.recordProviderEvent(a, { id: "evt-a", provider: "mock", externalEventId: "external-a", caseId: "case-a", eventHash: "hash-a", outcome: "verified" }); if (!result.accepted) throw new Error("event not accepted"); });
  await test("S07 duplicate provider event", async () => { const result = await service.recordProviderEvent(a, { id: "evt-b", provider: "mock", externalEventId: "external-a", caseId: "case-a", eventHash: "hash-b", outcome: "verified" }); if (result.accepted) throw new Error("duplicate accepted"); });
  await test("S08 decision insertion", async () => { await service.appendDecision(a, { id: "decision-a", caseId: "case-a", decision: "pending", reasonCode: "incomplete" }); });
  await test("S09 decision update denied", async () => { try { await runtime.query("UPDATE kyc_decisions SET decision='approved'"); } catch { return; } throw new Error("decision update accepted"); });
  await test("S10 decision delete denied", async () => { try { await runtime.query("DELETE FROM kyc_decisions"); } catch { return; } throw new Error("decision delete accepted"); });
  await test("S11 frontend context rejected", async () => { try { await service.getCase({ source: "frontend", userId: "user-a", businessId: "biz-a" }, "case-a"); } catch { return; } throw new Error("frontend context accepted"); });
  await test("S12 rollback on database failure", async () => { try { await service.createCase(a, { id: "case-a" }); } catch { return; } throw new Error("duplicate case did not fail"); });
  await test("S13 Company B case creation", async () => { const row = await service.createCase({ source: "server-authorized", userId: "user-b", businessId: "biz-b" }, { id: "case-b", subscriberType: "individual", businessId: "biz-a" }); if (row.business_id !== "biz-b") throw new Error("canonical business context not enforced"); });
  await test("S14 decision history", async () => { const history = await service.getDecisionHistory(a, "case-a"); if (history.length !== 1 || history[0].id !== "decision-a") throw new Error("decision history mismatch"); });
  await test("S15 pool context cleanup", async () => { const row = await service.getCase({ source: "server-authorized", userId: "user-b", businessId: "biz-b" }, "case-a"); if (row) throw new Error("reused pool context leaked Company A"); });
  await test("S16 cross-company write", async () => { try { await runtime.query("BEGIN; SELECT set_config('app.kyc_user_id','user-a',true); SELECT set_config('app.business_id','biz-a',true); INSERT INTO kyc_verification_cases(id,user_id,business_id,subscriber_type) VALUES ('cross-write','user-a','biz-b','individual'); COMMIT;"); } catch { return; } throw new Error("cross-company write accepted"); });
} catch (error) { results.push({ id: "SETUP", status: "FAIL", error: String(error.message || error) }); }
finally { await runtime?.end().catch(() => {}); await admin?.end().catch(() => {}); try { docker(["rm", "-f", name]); } catch {} }

const summary = { container: name, results, pass: results.filter((r) => r.status === "PASS").length, fail: results.filter((r) => r.status === "FAIL").length, blocked: results.filter((r) => r.status === "BLOCKED").length };
console.log(JSON.stringify(summary, null, 2));
if (summary.fail) process.exitCode = 1;
