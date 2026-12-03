import { createDisposableSecurityConfig, createSecurityPool, verifyPoolIdentity, issueCapability, withRuntimeTransaction, createBarrier, closeSecurityPools, assertSqlState, redactSensitive } from "./postgres-security-harness.mjs";

const required = ["DATABASE_URL", "BROKER_DATABASE_URL", "RUNTIME_DATABASE_URL", "SECURITY_DATABASE_NAME"];
const env = process.env;
for (const key of required) if (!String(env[key] || "").trim()) throw new Error(`Missing explicit ${key}; refusing fallback.`);
const config = createDisposableSecurityConfig({
  database: { url: env.DATABASE_URL, name: env.SECURITY_DATABASE_NAME, disposable: env.SECURITY_DATABASE_DISPOSABLE === "true" },
  broker: { url: env.BROKER_DATABASE_URL, role: "eazinvoice_tenant_broker", databaseName: env.SECURITY_DATABASE_NAME },
  runtime: { url: env.RUNTIME_DATABASE_URL, role: "eazinvoice_tenant_runtime", databaseName: env.SECURITY_DATABASE_NAME },
});
const ids = { a: env.SECURITY_USER_A || "security-user-a", b: env.SECURITY_USER_B || "security-user-b", bizA: env.SECURITY_BUSINESS_A || "security-business-a", bizB: env.SECURITY_BUSINESS_B || "security-business-b", payA: env.SECURITY_PAYMENT_A || "security-payment-a", payB: env.SECURITY_PAYMENT_B || "security-payment-b", invA: env.SECURITY_INVOICE_A || "security-invoice-a", invB: env.SECURITY_INVOICE_B || "security-invoice-b" };
const broker = createSecurityPool(config, "broker");
const runtime = createSecurityPool(config, "runtime", { max: 2 });
const results = [];
const record = (name, status, detail = "") => results.push({ name, status, detail: redactSensitive(detail) });

async function capability(user, business, seconds = 300) { return issueCapability(broker, user, business, "owner", new Date(Date.now() + seconds * 1000)); }
async function moduleA() {
  const capA = await capability(ids.a, ids.bizA);
  await withRuntimeTransaction(runtime, capA, async (c) => {
    await c.query("select count(*) from eazinvoice_payment_allocations where business_id=$1", [ids.bizA]);
    await c.query("insert into eazinvoice_payment_allocations (id,business_id,payment_id,invoice_id,allocated_amount,currency,status,idempotency_key) values ($1,$2,$3,$4,1,'INR','active',$5)", ["security-alloc-a", ids.bizA, ids.payA, ids.invA, "security-key-a"]);
  });
  const bad = capA.slice(0, -1) + (capA.endsWith("0") ? "1" : "0");
  await assertSqlState("invalid-capability insert", "42501", () => withRuntimeTransaction(runtime, bad, (c) => c.query("insert into eazinvoice_payment_allocations (id,business_id,payment_id,invoice_id,allocated_amount,currency,status,idempotency_key) values ('security-invalid-capability', $1, $2, $3, 1, 'INR','active','security-invalid-capability')", [ids.bizA, ids.payA, ids.invA])));
  record("restricted-role case: invalid capability", "PASS", "42501");
  record("restricted-role authorization", "PASS");
}
async function moduleB() {
  const [a, b] = await Promise.all([capability(ids.a, ids.bizA), capability(ids.b, ids.bizB)]); const barrier = createBarrier(2);
  await Promise.all([withRuntimeTransaction(runtime, a, async (c) => { await barrier(); await c.query("select count(*) from eazinvoice_payment_allocations where business_id=$1", [ids.bizA]); }), withRuntimeTransaction(runtime, b, async (c) => { await barrier(); await c.query("select count(*) from eazinvoice_payment_allocations where business_id=$1", [ids.bizB]); })]);
  record("concurrent tenant sessions", "PASS");
}
async function moduleC() { const cap = await capability(ids.a, ids.bizA); await withRuntimeTransaction(runtime, cap, (c) => c.query("select 1")); await withRuntimeTransaction(runtime, "", async (c) => { const r = await c.query("select public.eazinvoice_tenant_capability_valid_for_business($1)", [ids.bizA]); if (r.rows[0].eazinvoice_tenant_capability_valid_for_business) throw new Error("capability leaked"); }); record("pool context cleanup", "PASS", "harness pool only"); }
async function moduleD() {
  const cap = await capability(ids.a, ids.bizA);
  const cases = [
    ["cross-company payment reference", "23503", "$2", "$3"],
    ["cross-company invoice reference", "23503", "$2", "$3"],
    ["missing payment", "23503", "'missing'", "$2"],
    ["missing invoice", "23503", "$2", "'missing'"],
    ["null business", "23502", "$2", "$3"],
    ["null payment", "23502", "NULL", "$2"],
    ["null invoice", "23502", "$2", "NULL"],
  ];
  for (const [name, state, payment, invoice] of cases) {
    const id = `security-${name.replaceAll(" ", "-")}`;
    const business = name === "null business" ? "NULL" : "$1";
    const paymentSql = name === "null business" ? "$1" : payment;
    const invoiceSql = name === "null business" ? "$2" : invoice;
    const values = name === "cross-company payment reference" ? [ids.bizA, ids.payB, ids.invA] : name === "cross-company invoice reference" ? [ids.bizA, ids.payA, ids.invB] : name === "missing payment" ? [ids.bizA, ids.invA] : name === "missing invoice" ? [ids.bizA, ids.payA] : name === "null payment" ? [ids.bizA, ids.invA] : name === "null invoice" ? [ids.bizA, ids.payA] : name === "null business" ? [ids.payA, ids.invA] : [ids.bizA, ids.payA, ids.invA];
    await assertSqlState(name, state, () => withRuntimeTransaction(runtime, cap, (c) => c.query(`insert into eazinvoice_payment_allocations (id,business_id,payment_id,invoice_id,allocated_amount,currency,status,idempotency_key) values ('${id}',${business},${paymentSql},${invoiceSql},1,'INR','active','${id}')`, values)));
    const finalState = await withRuntimeTransaction(runtime, cap, (c) => c.query("select count(*)::int as count from eazinvoice_payment_allocations where id=$1", [id]));
    if (finalState.rows[0].count !== 0) throw new Error(`${name}: rejected write left a partial allocation`);
    record(`fk case: ${name}`, "PASS", state);
  }
  await assertSqlState("duplicate idempotency", "23505", () => withRuntimeTransaction(runtime, cap, (c) => c.query("insert into eazinvoice_payment_allocations (id,business_id,payment_id,invoice_id,allocated_amount,currency,status,idempotency_key) values ('security-duplicate',$1,$2,$3,1,'INR','active','security-key-a')", [ids.bizA, ids.payA, ids.invA])));
  record("fk case: duplicate idempotency", "PASS", "23505");
  const rollbackId = "security-rollback";
  await assert.rejects(() => withRuntimeTransaction(runtime, cap, async (c) => { await c.query("insert into eazinvoice_payment_allocations (id,business_id,payment_id,invoice_id,allocated_amount,currency,status,idempotency_key) values ($1,$2,$3,$4,1,'INR','active',$1)", [rollbackId, ids.bizA, ids.payA, ids.invA]); const error = new Error("forced rollback"); error.code = "P0001"; throw error; }));
  const check = await runtime.query("select count(*) from eazinvoice_payment_allocations where id=$1", [rollbackId]);
  if (check.rows[0].count !== "0") throw new Error("rollback left a partial allocation");
  record("fk case: multi-statement rollback", "PASS", "P0001");
  record("fk case: no partial allocation", "PASS");
  await withRuntimeTransaction(runtime, cap, async (c) => { const r = await c.query("select public.eazinvoice_tenant_capability_valid_for_business($1)", [ids.bizA]); if (!r.rows[0].eazinvoice_tenant_capability_valid_for_business) throw new Error("capability cleanup assertion setup failed"); });
  const clean = await runtime.query("select current_setting('app.authz_capability', true) as capability");
  if (clean.rows[0].capability) throw new Error("capability context leaked after rollback/transaction");
  record("fk case: capability cleanup", "PASS");
}
async function moduleE() { const cap = await capability(ids.a, ids.bizA, 1); const before = await withRuntimeTransaction(runtime, cap, (c) => c.query("select public.eazinvoice_tenant_capability_valid_for_business($1)", [ids.bizA])); if (!before.rows[0].eazinvoice_tenant_capability_valid_for_business) throw new Error("capability invalid before expiry"); await new Promise((resolve) => setTimeout(resolve, 1200)); const after = await withRuntimeTransaction(runtime, cap, (c) => c.query("select public.eazinvoice_tenant_capability_valid_for_business($1)", [ids.bizA])); if (after.rows[0].eazinvoice_tenant_capability_valid_for_business) throw new Error("capability remained valid after expiry"); record("natural capability expiry", "PASS"); }

try { await verifyPoolIdentity(broker, { databaseName: config.database.name, role: config.broker.role }); await verifyPoolIdentity(runtime, { databaseName: config.database.name, role: config.runtime.role }); await moduleA(); await moduleB(); await moduleC(); await moduleD(); await moduleE(); } catch (error) { record("integrated security acceptance", "FAIL", error.message); }
finally { await closeSecurityPools(broker, runtime); }
for (const result of results) console.log(`${result.status} ${result.name}${result.detail ? ` — ${result.detail}` : ""}`);
if (results.some((r) => r.status !== "PASS")) process.exitCode = 1;
