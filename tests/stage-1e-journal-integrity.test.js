import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createJournalRecord, readJournalRecord, transitionJournal, updateJournal } from "../scripts/stage-1e-journal-integrity.mjs";

const record = (runId = "run-b1") => ({ runId, container: `eazinvoice-stage1e-${runId.slice(4)}`, database: `eazinvoice_stage1e_${runId.slice(4)}`, ownershipLabel: `eazinvoice.stage1e.run=${runId}`, status: "INITIALIZING" });

test("B1-T01 creates versioned journal records with an actor", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-b1-"));
  const value = await createJournalRecord(dir, record(), { actor: "powershell-supervisor" });
  assert.equal(value.schemaVersion, 1); assert.equal(value.journalVersion, 1); assert.equal(value.actor, "powershell-supervisor");
});

test("B1-T02 CAS increments exactly once", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-b1-"));
  await createJournalRecord(dir, record(), { actor: "powershell-supervisor" });
  const next = await updateJournal(dir, "run-b1", 1, "ACTIVE", "node-runtime");
  assert.equal(next.journalVersion, 2); assert.equal((await readJournalRecord(dir, "run-b1")).status, "ACTIVE");
});

test("B1-T03 stale writers are rejected", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-b1-"));
  await createJournalRecord(dir, record(), { actor: "powershell-supervisor" });
  await updateJournal(dir, "run-b1", 1, "ACTIVE", "node-runtime");
  await assert.rejects(() => updateJournal(dir, "run-b1", 1, "ABANDONED", "watchdog"), /VERSION_CONFLICT/);
});

test("B1-T04 terminal CLEANED cannot be reopened", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-b1-"));
  await createJournalRecord(dir, record(), { actor: "powershell-supervisor" });
  await transitionJournal(dir, "run-b1", "ACTIVE", "node-runtime");
  await transitionJournal(dir, "run-b1", "CLEANUP_PENDING", "node-runtime");
  await transitionJournal(dir, "run-b1", "CLEANED", "powershell-supervisor");
  await assert.rejects(() => transitionJournal(dir, "run-b1", "ACTIVE", "node-runtime"), /Illegal/);
});

test("B1-T05 malformed legacy records fail closed for CAS", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-b1-"));
  const file = join(dir, "run-b1.json");
  await (await import("node:fs/promises")).writeFile(file, JSON.stringify({ ...record(), status: "ACTIVE" }));
  await assert.rejects(() => updateJournal(dir, "run-b1", 1, "ABANDONED", "watchdog"), /version/);
});

test("B1-T06 same-state updates remain versioned and coordinated", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-b1-"));
  await createJournalRecord(dir, record(), { actor: "powershell-supervisor" });
  await Promise.all([updateJournal(dir, "run-b1", 1, "INITIALIZING", "powershell-supervisor").catch((e) => e), updateJournal(dir, "run-b1", 1, "INITIALIZING", "node-runtime").catch((e) => e)]);
  const current = JSON.parse(await readFile(join(dir, "run-b1.json"), "utf8"));
  assert.equal(current.journalVersion, 2);
});

test("F03 rejects node, watchdog, and recovery attempts to finalize CLEANED", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-b1-"));
  await createJournalRecord(dir, record(), { actor: "powershell-supervisor" });
  await transitionJournal(dir, "run-b1", "ACTIVE", "node-runtime");
  await transitionJournal(dir, "run-b1", "ABANDONED", "watchdog");
  await assert.rejects(() => transitionJournal(dir, "run-b1", "CLEANED", "node-runtime"), /Unauthorized/);
  await assert.rejects(() => transitionJournal(dir, "run-b1", "CLEANED", "watchdog"), /Unauthorized/);
  await assert.rejects(() => transitionJournal(dir, "run-b1", "CLEANED", "recovery"), /Unauthorized/);
  assert.equal((await readJournalRecord(dir, "run-b1")).journalVersion, 3);
});

test("F02 injected publication failures remain inside protected CAS", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-b1-"));
  await createJournalRecord(dir, record(), { actor: "powershell-supervisor" });
  const failingFs = { open: async () => ({ writeFile: async () => { throw new Error("injected publication failure"); }, close: async () => {}, sync: async () => {} }), rename: async () => { throw new Error("rename failed"); }, unlink: async () => {} };
  await assert.rejects(() => updateJournal(dir, "run-b1", 1, "ACTIVE", "node-runtime", { fsImpl: failingFs }), /injected publication failure/);
  assert.equal((await readJournalRecord(dir, "run-b1")).journalVersion, 1);
});
