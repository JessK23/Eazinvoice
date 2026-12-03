import { Pool } from "pg";
import { expireVerifiedSession } from "../apps/api/src/session-acceptance-guards.js";

function fail(message) {
  console.error(`EXPIRY_HARNESS_FAIL: ${String(message).replace(/[\r\n]+/g, " ").slice(0, 240)}`);
  process.exitCode = 1;
}

if (process.env.NODE_ENV !== "test" || process.env.EAZINVOICE_E2E_EXPIRY_HARNESS !== "true") {
  fail("guarded disposable expiry harness is disabled");
} else {
  const databaseUrl = String(process.env.DATABASE_URL || "");
  const marker = String(process.env.EAZINVOICE_E2E_PG_MARKER || "");
  const expectedUserId = String(process.env.EAZINVOICE_E2E_EXPIRY_USER_ID || "");
  const parsed = (() => { try { return new URL(databaseUrl); } catch { return null; } })();
  if (!parsed || parsed.protocol !== "postgresql:" || parsed.hostname !== "127.0.0.1" || !marker || !expectedUserId) {
    fail("invalid disposable expiry harness configuration");
  } else {
    let input = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => { input += chunk; });
    process.stdin.on("end", async () => {
      let payload;
      try { payload = JSON.parse(input); } catch { fail("expiry input is invalid"); return; }
      const token = typeof payload?.token === "string" ? payload.token : "";
      const expiresAt = new Date(String(payload?.expiresAt || ""));
      if (!token || Number.isNaN(expiresAt.getTime())) { fail("expiry input is incomplete"); return; }
      const pool = new Pool({ connectionString: databaseUrl, max: 1, connectionTimeoutMillis: 5000 });
      const client = await pool.connect();
      try {
        await expireVerifiedSession({
          begin: () => client.query("BEGIN"),
          commit: () => client.query("COMMIT"),
          rollback: () => client.query("ROLLBACK"),
          query: (text, values) => client.query(text, values),
        }, { marker, token, expectedUserId, expiresAt });
        console.log("EXPIRY_HARNESS_PASS");
      } catch (error) {
        fail(error?.message || "expiry operation failed");
      } finally {
        client.release();
        await pool.end();
        input = "";
      }
    });
  }
}
