import {
  loadStateWithClient,
  saveStateToPostgresWithinTransaction,
} from "./postgres-state.js";
import { loadPersistedState, savePersistedState } from "./persistence.js";
import { syncCoreTablesFromState } from "./postgres-core-sync.js";
import { resolveStorageMode } from "./production-config.js";

export function wantsPostgresStorage(options = {}) {
  return resolveStorageMode(options) === "postgres";
}

export function isCoreTableSyncEnabled(options = {}) {
  const requested = options.coreTableSync ?? process.env.EAZINVOICE_CORE_TABLE_SYNC ?? "";
  return ["1", "true", "yes", "on"].includes(String(requested).trim().toLowerCase());
}

let queuedCoreState = null;
let coreSyncRunning = false;

function cloneState(state) {
  return JSON.parse(JSON.stringify(state ?? {}));
}

function scheduleCoreTableSync(state, options = {}) {
  if (!isCoreTableSyncEnabled(options)) return;
  queuedCoreState = cloneState(state);
  if (coreSyncRunning) return;

  coreSyncRunning = true;
  Promise.resolve()
    .then(async () => {
      while (queuedCoreState) {
        const nextState = queuedCoreState;
        queuedCoreState = null;
        await syncCoreTablesFromState(nextState, {
          auditEvent: "core_tables_runtime_synced",
          pruneChildRows: true,
          source: options.source || "runtime",
        });
      }
    })
    .catch((error) => {
      console.error("Postgres core table sync failed:", error.message);
    })
    .finally(() => {
      coreSyncRunning = false;
      if (queuedCoreState) scheduleCoreTableSync(queuedCoreState, options);
    });
}

export function createCoreTableSyncPersistenceAdapter(options = {}) {
  const baseAdapter = options.baseAdapter || {
    load: loadPersistedState,
    save: savePersistedState,
  };
  return {
    load() {
      return baseAdapter.load();
    },
    save(state) {
      baseAdapter.save(state);
      scheduleCoreTableSync(state, {
        ...options,
        source: options.source || "runtime-json",
      });
    },
  };
}

export async function createPostgresPersistenceAdapter(options = {}) {
  const globalStateService = options.globalStateService;
  if (!globalStateService || typeof globalStateService.load !== "function" || typeof globalStateService.mutate !== "function") {
    throw new Error("Postgres persistence requires an explicit global-state service.");
  }
  const loaded = await globalStateService.load();
  let currentVersion = loaded.version;
  return {
    load() {
      return loaded.state;
    },
    async reload() {
      const refreshed = await globalStateService.load();
      currentVersion = refreshed.version;
      return refreshed.state;
    },
    async save(state) {
      throw new Error("Company operational persistence must use the authorized company data plane.");
    },
    async mutateState(mutation, context = {}) {
      throw new Error("Company operational mutations must use the authorized company data plane.");
    },
  };
}

export function createTransactionScopedPostgresPersistenceAdapter(options = {}) {
  const client = options.client;
  if (!client || typeof client.query !== "function") throw new Error("A shared PostgreSQL client is required.");
  if (!options.state || typeof options.state !== "object") throw new Error("A loaded authoritative state is required.");
  let currentState = options.state;
  let currentVersion = options.version ?? null;
  const footprint = options.footprint;
  let writeQueue = Promise.resolve();

  function enqueueWrite(operation) {
    const next = writeQueue.then(() => {
      footprint?.assertCanMutate?.();
      return operation();
    });
    writeQueue = next;
    return next;
  }

  async function persistSnapshot(state) {
    const metadata = await saveStateToPostgresWithinTransaction(client, state, {
      source: options.source || "test-shared-transaction",
      sourcePath: "postgres",
      ...(currentVersion === null ? {} : { expectedVersion: currentVersion }),
    });
    currentState = state;
    currentVersion = metadata.version;
    return metadata;
  }

  return {
    load() {
      return currentState;
    },
    async save(state) {
      return enqueueWrite(() => persistSnapshot(state));
    },
    reload() {
      return currentState;
    },
    async mutateState(mutation) {
      return enqueueWrite(async () => {
        const outcome = await mutation(currentState, { version: currentVersion, client });
        if (outcome?.persist === false) return { ...outcome, state: currentState, version: currentVersion };
        const nextState = outcome?.state || currentState;
        await persistSnapshot(nextState);
        return { ...outcome, state: currentState, version: currentVersion };
      });
    },
    state() {
      return currentState;
    },
    version() {
      return currentVersion;
    },
    async flush() {
      await writeQueue;
      return { state: currentState, version: currentVersion };
    },
  };
}

export async function loadTransactionScopedPostgresState(client) {
  return loadStateWithClient(client, { lock: true });
}
