import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStage1eWatchdog, writeStage1eHeartbeat } from "../scripts/stage-1e-watchdog.mjs";

test("watchdog detects stale heartbeat", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-watchdog-")); const file = join(dir, "heartbeat.json");
  await writeFile(file, JSON.stringify({ timestamp: Date.now() - 10000 })); let reason;
  const watchdog = createStage1eWatchdog({ heartbeatFile: file, timeoutMs: 100, onLost: (event) => { reason = event.reason; } });
  await new Promise((resolve) => setTimeout(resolve, 350)); watchdog.stop(); assert.equal(reason, "stale-heartbeat");
});

test("heartbeat writes a timestamped run record", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-watchdog-")); const file = join(dir, "heartbeat.json");
  await writeStage1eHeartbeat(file, { runId: "run-a1", parentStartTime: "x" }); const record = JSON.parse(await (await import("node:fs/promises")).readFile(file, "utf8"));
  assert.equal(record.runId, "run-a1"); assert.ok(record.timestamp);
});
