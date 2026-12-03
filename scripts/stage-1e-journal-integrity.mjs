import { mkdir, open, readFile, rename, unlink, rmdir } from "node:fs/promises";
import { join } from "node:path";

export const JOURNAL_SCHEMA_VERSION = 1;
export const INITIAL_JOURNAL_VERSION = 1;
export const JOURNAL_STATES = Object.freeze(["INITIALIZING", "ACTIVE", "ABANDONED", "CLEANUP_PENDING", "CLEANED"]);
export const JOURNAL_ACTORS = Object.freeze(["powershell-supervisor", "node-runtime", "watchdog", "recovery"]);
const ACTOR_TRANSITIONS = Object.freeze({
  "powershell-supervisor": new Set(JOURNAL_STATES),
  "node-runtime": new Set(["INITIALIZING", "ACTIVE", "ABANDONED", "CLEANUP_PENDING"]),
  watchdog: new Set(["ABANDONED"]),
  recovery: new Set(["CLEANUP_PENDING"])
});
const TERMINAL = "CLEANED";
const LOCK_ATTEMPTS = 20;

const transitions = new Map([
  ["INITIALIZING", new Set(["INITIALIZING", "ACTIVE", "ABANDONED", "CLEANUP_PENDING"])],
  ["ACTIVE", new Set(["ACTIVE", "ABANDONED", "CLEANUP_PENDING"])],
  ["ABANDONED", new Set(["ABANDONED", "CLEANUP_PENDING", "CLEANED"])],
  ["CLEANUP_PENDING", new Set(["CLEANUP_PENDING", "CLEANED"])],
  ["CLEANED", new Set(["CLEANED"])]
]);

function identity(record) {
  if (!/^run-[a-z0-9]+$/.test(String(record?.runId)) || !String(record?.ownershipLabel || "").endsWith(record.runId)) {
    throw new Error("Invalid Stage 1E journal identity");
  }
}

export function validateJournalRecord(record, { allowLegacy = false } = {}) {
  identity(record);
  if (!JOURNAL_STATES.includes(record.status)) throw new Error("Invalid Stage 1E journal state");
  if (record.schemaVersion !== JOURNAL_SCHEMA_VERSION || !Number.isInteger(record.journalVersion) || record.journalVersion < 1) {
    if (allowLegacy && record.schemaVersion === undefined && record.journalVersion === undefined) return record;
    throw new Error("Unsupported or missing Stage 1E journal version");
  }
  if (!JOURNAL_ACTORS.includes(record.actor)) throw new Error("Invalid Stage 1E journal actor");
  return record;
}

export function validateActorTransition(actor, nextState) {
  if (!JOURNAL_ACTORS.includes(actor) || !ACTOR_TRANSITIONS[actor]?.has(nextState)) {
    throw new Error(`Unauthorized Stage 1E journal actor transition: ${actor} -> ${nextState}`);
  }
}

async function acquireLock(directory, runId, { fsImpl = { mkdir, open, readFile, unlink, rmdir }, maxAttempts = LOCK_ATTEMPTS, retryDelayMs = 25 } = {}) {
  const lockPath = join(directory, `${runId}.lock`);
  const token = `${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      await fsImpl.mkdir(lockPath, { recursive: false });
      const handle = await fsImpl.open(join(lockPath, "owner"), "wx", 0o600);
      await handle.writeFile(JSON.stringify({ token, pid: process.pid, createdAt: new Date().toISOString() }), "utf8");
      await handle.close();
      return async () => {
        try {
          const owner = JSON.parse(await fsImpl.readFile(join(lockPath, "owner"), "utf8"));
          if (owner.token !== token) throw new Error("Stage 1E journal lock ownership changed");
          await fsImpl.unlink(join(lockPath, "owner")).catch((error) => { if (error.code !== "ENOENT") throw error; });
          await fsImpl.rmdir(lockPath);
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
        }
      };
    } catch (error) {
      if (!(["EEXIST", "EACCES", "EPERM"].includes(error.code))) throw error;
      if (attempt === maxAttempts - 1) throw new Error("JOURNAL_LOCK_HELD: Stage 1E journal coordination timed out");
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
  throw new Error("JOURNAL_LOCK_HELD");
}

async function publish(directory, value, { fsImpl = { open, rename, unlink } } = {}) {
  const finalPath = join(directory, `${value.runId}.json`);
  const tempPath = join(directory, `.${value.runId}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`);
  let handle;
  try {
    handle = await fsImpl.open(tempPath, "wx", 0o600);
    await handle.writeFile(JSON.stringify(value), "utf8");
    if (typeof handle.sync === "function") await handle.sync();
    await handle.close(); handle = undefined;
    await fsImpl.rename(tempPath, finalPath);
    return value;
  } catch (error) {
    await handle?.close().catch(() => {});
    await fsImpl.unlink(tempPath).catch(() => {});
    throw error;
  }
}

export async function readJournalRecord(directory, runId) {
  try { return JSON.parse(await readFile(join(directory, `${runId}.json`), "utf8")); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

export async function createJournalRecord(directory, record, { actor, fsImpl } = {}) {
  const value = { ...record, schemaVersion: JOURNAL_SCHEMA_VERSION, journalVersion: INITIAL_JOURNAL_VERSION, actor: actor || record.actor, updatedAt: record.updatedAt || new Date().toISOString() };
  validateJournalRecord(value);
  await mkdir(directory, { recursive: true });
  const release = await acquireLock(directory, value.runId);
  try {
    if (await readJournalRecord(directory, value.runId)) throw new Error("Stage 1E journal already exists");
    return await publish(directory, value, { fsImpl });
  } finally { await release(); }
}

export async function updateJournal(directory, runId, expectedVersion, nextState, actor, { reason, fsImpl } = {}) {
  if (!JOURNAL_STATES.includes(nextState)) throw new Error("Invalid Stage 1E journal transition state");
  if (!actor) throw new Error("Stage 1E journal actor is required");
  validateActorTransition(actor, nextState);
  await mkdir(directory, { recursive: true });
  const release = await acquireLock(directory, runId);
  try {
    const current = await readJournalRecord(directory, runId);
    if (!current) throw new Error("Stage 1E journal record is missing");
    validateJournalRecord(current);
    if (current.journalVersion !== expectedVersion) throw new Error("JOURNAL_VERSION_CONFLICT: stale Stage 1E journal writer");
    if (!transitions.get(current.status)?.has(nextState)) throw new Error(`Illegal Stage 1E journal transition: ${current.status} -> ${nextState}`);
    const next = { ...current, status: nextState, journalVersion: current.journalVersion + 1, actor, updatedAt: new Date().toISOString() };
    if (reason) next.reason = reason;
    validateJournalRecord(next);
    return await publish(directory, next, { fsImpl });
  } finally { await release(); }
}

export async function transitionJournal(directory, runId, nextState, actor, options = {}) {
  const current = await readJournalRecord(directory, runId);
  if (!current) throw new Error("Stage 1E journal record is missing");
  return updateJournal(directory, runId, current.journalVersion, nextState, actor, options);
}
