export const CANONICAL_D02_ASSERTION_IDS = Object.freeze(["A01", "A02", "A04", "A05", "A15", "C01", "C02", "D05", "D06", "E01", "E03"]);

function expectSqlState(error, code) { if (error?.code !== code) throw new Error(`expected SQLSTATE ${code}, received ${error?.code || "none"}`); }
async function expectDenied(fn, code = "42501") { try { await fn(); throw new Error(`expected SQLSTATE ${code}`); } catch (error) { expectSqlState(error, code); } }

export async function runCanonicalD02Assertions({ executor, fixtures = {} } = {}) {
  if (!executor || typeof executor.transaction !== "function" || typeof executor.query !== "function") throw new Error("Canonical D02 executor is required");
  const a = { userId: "id-a", businessId: "biz-a", capability: fixtures.capabilityA || "capability-a" };
  const b = { userId: "id-b", businessId: "biz-b", capability: fixtures.capabilityB || "capability-b" };
  const results = [];
  const check = async (id, fn) => { try { await fn(); results.push({ id, status: "PASS" }); } catch (error) { results.push({ id, status: "FAIL", error: executor.redactError(error) }); } };
  await check("A01", () => executor.transaction("runtime", a, (client) => client.query("SELECT 1 FROM eazinvoice_records WHERE business_id=$1", ["biz-a"])));
  await check("A02", async () => { const result = await executor.transaction("runtime", b, (client) => client.query("SELECT count(*)::int AS count FROM eazinvoice_records WHERE business_id=$1", ["biz-a"])); if (Number(result.rows?.[0]?.count || 0) !== 0) throw new Error("cross-company row visible"); });
  await check("A04", () => executor.transaction("runtime", a, (client) => client.query("INSERT INTO kyc_consents(id,case_id,user_id,business_id,provider,purpose,version,granted_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now())", ["d02-cons-a", "d02-case-a", "id-a", "biz-a", "mock", "identity", "1"])));
  await check("A05", async () => { const result = await executor.transaction("runtime", a, (client) => client.query("SELECT count(*)::int AS count FROM eazinvoice_records WHERE business_id=$1", ["biz-b"])); if (Number(result.rows?.[0]?.count || 0) !== 0) throw new Error("cross-company row visible"); });
  await check("A15", async () => { const result = await executor.transaction("runtime", {}, (client) => client.query("SELECT count(*)::int AS count FROM eazinvoice_records")); if (Number(result.rows?.[0]?.count || 0) !== 0) throw new Error("missing context accepted"); });
  await check("C01", () => executor.transaction("runtime", a, (client) => client.query("INSERT INTO kyc_provider_events(id,provider,external_event_id,case_id,user_id,business_id,event_hash,outcome) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)", ["d02-event-a", "mock", "d02-external-a", "d02-case-a", "id-a", "biz-a", "hash-a", "verified"])));
  await check("C02", () => expectDenied(() => executor.transaction("runtime", a, (client) => client.query("INSERT INTO kyc_provider_events(id,provider,external_event_id,case_id,user_id,business_id,event_hash,outcome) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)", ["d02-event-dup", "mock", "d02-external-a", "d02-case-a", "id-a", "biz-a", "hash-b", "verified"])), "23505"));
  await check("D05", () => expectDenied(() => executor.transaction("runtime", a, (client) => client.query("UPDATE kyc_decisions SET decision='approved' WHERE id=$1", ["d02-seed-decision"]))));
  await check("D06", () => expectDenied(() => executor.transaction("runtime", a, (client) => client.query("DELETE FROM kyc_decisions WHERE id=$1", ["d02-seed-decision"]))));
  await check("E01", () => executor.transaction("runtime", a, (client) => client.query("INSERT INTO kyc_evidence(id,case_id,user_id,business_id,provider,evidence_type,evidence_hash,expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now()+interval '1 day')", ["d02-evidence-a", "d02-case-a", "id-a", "biz-a", "mock", "identity", "hash-a"])));
  await check("E03", async () => { const result = await executor.transaction("runtime", a, (client) => client.query("SELECT expires_at IS NOT NULL AS present FROM kyc_evidence WHERE id=$1", ["d02-evidence-a"])); if (!result.rows?.[0]?.present) throw new Error("retention metadata missing"); });
  return { results, pass: results.filter((x) => x.status === "PASS").length, fail: results.filter((x) => x.status === "FAIL").length, blocked: 0 };
}
