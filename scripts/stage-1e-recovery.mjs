import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { createJournalRecord, readJournalRecord, transitionJournal, updateJournal, validateJournalRecord } from "./stage-1e-journal-integrity.mjs";

function safeRecord(record = {}) {
  return { schemaVersion: 1, journalVersion: 1, runId: record.runId, container: record.container, database: record.database, ownershipLabel: record.ownershipLabel, status: record.status || "ACTIVE", updatedAt: record.updatedAt || new Date().toISOString(), actor: record.actor || "node-runtime" };
}

export async function writeStage1eRunRecord(directory, record, options = {}) {
  const fsImpl = options.fsImpl;
  const existing = await readJournalRecord(directory, record.runId);
  if (existing) return updateJournal(directory, record.runId, existing.journalVersion, record.status || existing.status, record.actor || "node-runtime", { reason: record.reason, fsImpl });
  return createJournalRecord(directory, safeRecord(record), { actor: record.actor || "node-runtime", fsImpl });
}

export { readJournalRecord, transitionJournal, updateJournal, validateJournalRecord };

export async function discoverStage1eOrphans(directory, { now = Date.now(), staleMs = 300000 } = {}) {
  const results = [];
  for (const name of await readdir(directory).catch(() => [])) {
    if (!name.startsWith("run-") || !name.endsWith(".json")) continue;
    const record = JSON.parse(await readFile(join(directory, name), "utf8"));
    if (record.status !== "CLEANED" && now - Date.parse(record.updatedAt) > staleMs) results.push({ ...record, status: "ABANDONED" });
  }
  return results;
}

export async function authorizeStage1eRecovery(record, { authorization, inspect, remove } = {}) {
  if (authorization !== true) throw new Error("Stage 1E recovery requires explicit authorization");
  if (!record?.runId || !record?.ownershipLabel?.endsWith(record.runId)) throw new Error("Invalid recovery ownership record");
  const current = await inspect(record);
  if (!current?.owned || current.runId !== record.runId || current.ownershipLabel !== record.ownershipLabel) throw new Error("Recovery ownership verification failed");
  const result = await remove(record);
  if (!result?.absent) throw new Error("Recovery did not verify resource absence");
  return { ...record, status: "CLEANED", verified: true };
}
