import path from "node:path";
import { runOfflinePreflight } from "./migration-safety.mjs";

const root = process.cwd();
const trackArg = process.argv.find((arg) => arg.startsWith("--track="));
if (!trackArg) throw new Error("Usage: node scripts/migration-preflight.mjs --track=<approved-track>");
try {
  const result = runOfflinePreflight(root, trackArg.slice("--track=".length));
  console.log(`Migration preflight passed for track ${result.trackName}.`);
} catch (error) {
  console.error(`Migration preflight rejected: ${error.message}`);
  process.exitCode = 1;
}
