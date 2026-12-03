import { getTargetProfile, validateTargetIdentity } from "./phase-3a-upgrade-rehearsal.mjs";

function requireAuthorizedTarget({ target, authorized, execute = false } = {}) {
  if (authorized !== true || execute !== true) throw new Error("Recovery execution requires separate explicit authorization");
  const selected = target || getTargetProfile();
  validateTargetIdentity(selected);
  return selected;
}

function sqlstate(error) { return error?.code || null; }

export async function runRollbackRecoveryTest({ client, target, authorized, execute, setup, mutate, failureSql = "SELECT 1 / 0", captureState, expectedSqlState = "22012" } = {}) {
  const selected = requireAuthorizedTarget({ target, authorized, execute });
  if (!client || typeof client.query !== "function") throw new Error("A PostgreSQL client is required");
  if (typeof setup !== "function" || typeof mutate !== "function" || typeof captureState !== "function") throw new Error("Rollback evidence callbacks are required");
  const before = await captureState("before");
  let failure;
  try {
    await client.query("BEGIN");
    await setup(client);
    await mutate(client);
    await client.query(failureSql);
    throw new Error("Deterministic rollback failure did not occur");
  } catch (error) {
    failure = error;
    try { await client.query("ROLLBACK"); } catch (rollbackError) { throw Object.assign(new Error("Rollback failed"), { code: sqlstate(rollbackError), cause: rollbackError }); }
  }
  if (sqlstate(failure) !== expectedSqlState) throw Object.assign(new Error(`Unexpected rollback SQLSTATE: ${sqlstate(failure) || "none"}`), { code: "SQLSTATE_MISMATCH", cause: failure });
  const after = await captureState("after");
  const finalStateVerified = JSON.stringify(before) === JSON.stringify(after);
  if (!finalStateVerified) throw new Error("Rollback final-state verification failed");
  return { status: "PASS", targetId: selected.targetId, rollbackConfirmed: true, finalStateVerified, sqlstate: sqlstate(failure), ledgerEntryCreated: false };
}

export async function runPartialStateRecoveryTest({ target, authorized, execute, captureCheckpoint, applyInterruptedStep, verifyState, expectedSqlState } = {}) {
  const selected = requireAuthorizedTarget({ target, authorized, execute });
  if (typeof captureCheckpoint !== "function" || typeof applyInterruptedStep !== "function" || typeof verifyState !== "function") throw new Error("Partial-state evidence callbacks are required");
  const checkpoint = await captureCheckpoint();
  let failure;
  try { await applyInterruptedStep(); } catch (error) { failure = error; }
  if (!failure) throw new Error("Controlled interruption did not occur");
  if (expectedSqlState && sqlstate(failure) !== expectedSqlState) throw Object.assign(new Error(`Unexpected partial-state SQLSTATE: ${sqlstate(failure) || "none"}`), { code: "SQLSTATE_MISMATCH", cause: failure });
  const state = await verifyState();
  if (!state || state.ledgerMarkedComplete || state.incompleteMigrationUndetected) throw new Error("Partial state was not detected fail-closed");
  return { status: "PASS", targetId: selected.targetId, partialStateDetected: true, ledgerMarkedComplete: false, sqlstate: sqlstate(failure), checkpoint, state };
}
