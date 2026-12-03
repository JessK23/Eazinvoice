import { createStore } from "./store.js";
import {
  createTransactionScopedPostgresPersistenceAdapter,
  loadTransactionScopedPostgresState,
} from "./postgres-persistence-adapter.js";
import { withRollbackOnlyPostgresTransaction } from "./postgres-write-footprint.js";

export async function withSharedPostgresSetupTransaction(callback, options = {}) {
  if (typeof callback !== "function") throw new Error("A shared setup callback is required.");
  return withRollbackOnlyPostgresTransaction(async (client, transaction) => {
    const loaded = await loadTransactionScopedPostgresState(client);
    const persistenceAdapter = createTransactionScopedPostgresPersistenceAdapter({
      client,
      state: loaded.state,
      version: loaded.version,
      footprint: transaction.footprint,
      source: options.source || "test-shared-setup-transaction",
    });
    const store = createStore(loaded.state, {
      persist: true,
      persistenceAdapter,
      useSupabaseEmailOtp: false,
    });
    const result = await callback({
      client,
      store,
      persistenceAdapter,
      footprint: transaction.footprint,
    });
    await persistenceAdapter.flush();
    return result;
  }, options);
}

