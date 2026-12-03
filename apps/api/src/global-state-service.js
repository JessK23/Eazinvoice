import { loadAuthoritativeStateFromPostgres, withAuthoritativeStateMutation } from "./postgres-state.js";

function requireAuthorizedPool(pool) {
  if (!pool || typeof pool.connect !== "function" || typeof pool.query !== "function") {
    throw new Error("Global-state service requires an explicitly authorized PostgreSQL pool.");
  }
  return pool;
}

export function createGlobalStateService({ pool, authorization = "", role = "" } = {}) {
  const authorizedPool = requireAuthorizedPool(pool);
  if (String(authorization).trim() !== "eazinvoice-global-state-service") {
    throw new Error("Global-state service authorization is invalid.");
  }
  if (String(role).trim() !== "eazinvoice_global_state_service") {
    throw new Error("Global-state service requires the dedicated PostgreSQL service role.");
  }
  return Object.freeze({
    load: () => loadAuthoritativeStateFromPostgres({ pool: authorizedPool }),
    mutate: (mutation, options = {}) => withAuthoritativeStateMutation(mutation, { ...options, pool: authorizedPool }),
    platformOnly: true,
    pool: authorizedPool,
  });
}
