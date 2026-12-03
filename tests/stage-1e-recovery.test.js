import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { authorizeStage1eRecovery, discoverStage1eOrphans, writeStage1eRunRecord } from "../scripts/stage-1e-recovery.mjs";

test("recovery discovers stale owned runs without deleting", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-recovery-"));
  await writeStage1eRunRecord(dir, { runId: "run-a1", container: "eazinvoice-stage1e-a1", database: "eazinvoice_stage1e_a1", ownershipLabel: "eazinvoice.stage1e.run-run-a1", updatedAt: "2000-01-01T00:00:00.000Z" });
  const found = await discoverStage1eOrphans(dir, { now: Date.now(), staleMs: 1 }); assert.equal(found[0].status, "ABANDONED");
});

test("recovery publishes a complete record atomically and ignores temporary files", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-recovery-"));
  await writeStage1eRunRecord(dir, { runId: "run-atomic", container: "eazinvoice-stage1e-atomic", database: "eazinvoice_stage1e_atomic", ownershipLabel: "eazinvoice.stage1e.run-run-atomic" });
  const records = await readdir(dir);
  assert.deepEqual(records, ["run-atomic.json"]);
  const found = await discoverStage1eOrphans(dir, { now: Date.now(), staleMs: 60_000 });
  assert.equal(found.length, 0);
});

test("recovery preserves the previously published record when atomic publication fails", async () => {
  const dir = await mkdtemp(join(tmpdir(), "stage1e-recovery-"));
  const record = { runId: "run-preserve", container: "eazinvoice-stage1e-preserve", database: "eazinvoice_stage1e_preserve", ownershipLabel: "eazinvoice.stage1e.run-run-preserve" };
  await writeStage1eRunRecord(dir, record);
  const failingFs = { open: async () => ({ writeFile: async () => { throw new Error("write failed"); }, close: async () => {}, sync: async () => {} }), rename: async () => { throw new Error("rename failed"); }, unlink: async () => {} };
  await assert.rejects(() => writeStage1eRunRecord(dir, { ...record, status: "ACTIVE" }, { fsImpl: failingFs }), /write failed/);
  const found = await discoverStage1eOrphans(dir, { now: Date.now(), staleMs: 60_000 });
  assert.equal(found.length, 0);
});

test("recovery requires authorization and rechecks ownership", async () => {
  const record = { runId: "run-a1", ownershipLabel: "eazinvoice.stage1e.run-run-a1" };
  await assert.rejects(() => authorizeStage1eRecovery(record, { authorization: false }), /authorization/);
  const result = await authorizeStage1eRecovery(record, { authorization: true, inspect: async () => ({ owned: true, runId: "run-a1", ownershipLabel: record.ownershipLabel }), remove: async () => ({ absent: true }) });
  assert.equal(result.verified, true);
});
