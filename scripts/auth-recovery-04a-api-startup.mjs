import fs from "node:fs";
import { spawn } from "node:child_process";

function loadEnv() {
  const out = {};
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) out[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
  return out;
}

const env = loadEnv();
const rehearsalDb = process.argv[2];
if (!rehearsalDb) throw new Error("Usage: node scripts/auth-recovery-04a-api-startup.mjs <rehearsal-db>");
const url = new URL(env.DATABASE_URL);
url.pathname = `/${rehearsalDb}`;
const childEnv = {
  ...process.env,
  ...env,
  DATABASE_URL: url.toString(),
  EAZINVOICE_STORAGE: "postgres",
  NODE_ENV: "test",
  EAZINVOICE_ENV: "test",
  PORT: "3011",
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: ""
};
const child = spawn(process.execPath, ["apps/api/src/server.js"], { env: childEnv, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
let output = "";
child.stdout.on("data", (chunk) => { output += chunk.toString(); });
child.stderr.on("data", (chunk) => { output += chunk.toString(); });
const deadline = Date.now() + 15000;
let healthy = false;
while (Date.now() < deadline && child.exitCode === null) {
  try {
    const response = await fetch("http://127.0.0.1:3011/health");
    if (response.ok) { healthy = true; break; }
  } catch {}
  await new Promise((resolve) => setTimeout(resolve, 250));
}
if (child.exitCode === null) child.kill();
await new Promise((resolve) => child.once("close", resolve));
const safeOutput = output.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted-db-url]").slice(-1200);
console.log(JSON.stringify({ status: healthy ? "PASS" : "FAIL", database: rehearsalDb, port: 3011, output: safeOutput }));
if (!healthy) process.exitCode = 1;
