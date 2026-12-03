import { readFile, writeFile } from "node:fs/promises";

export function createStage1eWatchdog({ heartbeatFile, parentPid, parentStartTime, timeoutMs = 5000, onLost } = {}) {
  let timer;
  let stopped = false;
  const check = async () => {
    if (stopped) return;
    try {
      const heartbeat = JSON.parse(await readFile(heartbeatFile, "utf8"));
      const stale = Date.now() - Number(heartbeat.timestamp) > timeoutMs;
      let parentAlive = true;
      if (parentPid) {
        try { process.kill(Number(parentPid), 0); } catch { parentAlive = false; }
      }
      if (stale || !parentAlive || (parentStartTime && heartbeat.parentStartTime !== parentStartTime)) {
        stopped = true;
        clearInterval(timer);
        await onLost?.({ reason: stale ? "stale-heartbeat" : "parent-lost" });
      }
    } catch (error) { if (error.code !== "ENOENT") await onLost?.({ reason: "heartbeat-read-failed", error }); }
  };
  timer = setInterval(check, Math.max(250, Math.floor(timeoutMs / 2)));
  timer.unref?.();
  return { stop() { stopped = true; clearInterval(timer); } };
}

export async function writeStage1eHeartbeat(file, metadata = {}) { await writeFile(file, JSON.stringify({ ...metadata, timestamp: Date.now() }), { mode: 0o600 }); }

export async function readStage1eRunRecord(file) { try { return JSON.parse(await readFile(file, "utf8")); } catch (error) { if (error.code === "ENOENT") return null; throw error; } }
