const PROHIBITED = /(?:journal|ledger|financial.?event|accounting.?period|opening.?balance|revers|trial.?balance|reconcil)/i;

export function createLegacyFinancialStoreGuard(store, { enabled = false, onViolation } = {}) {
  if (!enabled) return store;
  if (!store || typeof store !== "object") throw new Error("Legacy financial-store guard requires a store object.");
  return new Proxy(store, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof value !== "function" || !PROHIBITED.test(String(property))) return value;
      return (...args) => {
        const evidence = { method: String(property), operation: "prohibited_legacy_financial_store", argumentCount: args.length };
        onViolation?.(evidence);
        throw Object.assign(new Error(`Acceptance rejected prohibited legacy financial-store operation: ${String(property)}`), { code: "LEGACY_FINANCIAL_STORE_ACCESS", evidence });
      };
    },
  });
}

export const PROHIBITED_LEGACY_FINANCIAL_OPERATION = PROHIBITED;
