function text(value) {
  return String(value ?? "").trim();
}

function active(account) {
  return String(account?.status || "active").toLowerCase() === "active";
}

function canonicalParts(accountId) {
  const match = text(accountId).match(/^([^:]+):([^:]+):([^:]+)$/);
  return match ? { ownerUserId: match[1], businessId: match[2], accountCode: match[3] } : null;
}

/**
 * Resolve one state-backed ledger account for an already-authorized business.
 * Canonical PostgreSQL IDs may resolve to the preserved legacy state ID only
 * when their owner, business, and code all match; no arbitrary code fallback
 * or cross-business selection is permitted.
 */
export function resolveBusinessLedgerAccount(state = {}, context = {}) {
  const businessId = text(context.businessId);
  const ownerUserId = text(context.ownerUserId);
  const requestedId = text(context.accountId);
  const requestedCode = text(context.accountCode).toUpperCase();
  if (!businessId) throw new Error("Business is required for ledger account resolution.");

  const accounts = (Array.isArray(state.ledgerAccounts) ? state.ledgerAccounts : [])
    .filter((account) => active(account) && text(account.businessId) === businessId);
  let code = requestedCode;
  if (requestedId) {
    const exact = accounts.filter((account) => text(account.id) === requestedId);
    if (exact.length === 1) return exact[0];
    if (exact.length > 1) throw new Error("Ledger account identity is ambiguous.");
    const parts = canonicalParts(requestedId);
    if (!parts || (ownerUserId && parts.ownerUserId !== ownerUserId) || parts.businessId !== businessId) {
      throw new Error("Ledger account does not belong to this business.");
    }
    if (code && code !== parts.accountCode.toUpperCase()) {
      throw new Error("Ledger account identity does not match its account code.");
    }
    code = parts.accountCode.toUpperCase();
  }
  if (!code) throw new Error("Ledger account code or identity is required.");
  const candidates = accounts.filter((account) => text(account.accountCode).toUpperCase() === code);
  if (candidates.length !== 1) throw new Error("Ledger account is missing or ambiguous.");
  return candidates[0];
}

export function assertLedgerAccountShape(account, expected = {}) {
  if (!account) throw new Error("Ledger account is required.");
  if (expected.accountType && text(account.accountType).toLowerCase() !== text(expected.accountType).toLowerCase()) {
    throw new Error("Ledger account type is not eligible.");
  }
  if (expected.normalBalance && text(account.normalBalance).toLowerCase() !== text(expected.normalBalance).toLowerCase()) {
    throw new Error("Ledger account normal balance is not eligible.");
  }
  if (expected.accountRole && text(account.accountRole) !== text(expected.accountRole)) {
    throw new Error("Ledger account role is not eligible.");
  }
  return account;
}
