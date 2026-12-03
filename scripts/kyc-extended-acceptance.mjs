import { createBarrier } from "./postgres-security-harness.mjs";

export const KYC_EXTENDED_CASES = Object.freeze([
  ["KYC-09", "FORCE RLS protects KYC tables", "runtime", "Verify relforcerowsecurity and deny tenant cross-company reads."],
  ["KYC-10", "Cross-company KYC operations are denied", "runtime", "Writer decision for another company's case must fail with 42501."],
  ["KYC-11", "Case/company/subject mismatches are rejected", "runtime", "Guarded function rejects each mismatched identity tuple."],
  ["KYC-12", "Historical decisions are append-only", "runtime", "Direct UPDATE, DELETE and TRUNCATE attempts are rejected; history is unchanged."],
  ["KYC-13", "Approval, rejection and revocation update one effective pointer", "runtime", "Each committed decision preserves history and exactly one effective pointer."],
  ["KYC-14", "Identical decision retries are idempotent", "runtime", "Same decision identity returns idempotent success without a duplicate row."],
  ["KYC-15", "Conflicting duplicate decisions fail", "runtime", "Same identity with changed decision data fails with 23505."],
  ["KYC-16", "Rollback preserves prior effective state", "runtime", "Failed transaction leaves committed history and pointer unchanged."],
  ["KYC-17", "Concurrent decisions serialize consistently", "runtime", "Two independent writer connections overlap under the company advisory lock."],
  ["KYC-18", "Reader observes committed decisions only", "runtime", "Independent reader cannot observe an uncommitted decision."],
  ["KYC-19", "Revocation removes entitlement eligibility", "blocked", "Requires entitlement authority objects from excluded candidate migration 051."],
  ["KYC-20", "Missing trusted reader fails closed", "blocked", "No approved trusted-reader contract or role exists in the reviewed chain."],
]);

export function extendedAcceptanceInventory() {
  return KYC_EXTENDED_CASES.map(([id, title, status, property]) => ({ id, title, status, property, executed: false }));
}

export function evaluateExtendedResults(results) {
  if (!Array.isArray(results) || results.length !== KYC_EXTENDED_CASES.length) return { status: "BLOCKED", exitCode: 1, reason: "KYC-09 through KYC-20 results are incomplete" };
  const expected = new Set(KYC_EXTENDED_CASES.map(([id]) => id));
  const ids = results.map((entry) => entry?.id);
  if (new Set(ids).size !== ids.length || ids.some((id) => !expected.has(id))) return { status: "BLOCKED", exitCode: 1, reason: "KYC-09 through KYC-20 results contain duplicate or unexpected IDs" };
  const blockedIds = new Set(KYC_EXTENDED_CASES.filter(([, , status]) => status === "blocked").map(([id]) => id));
  if (results.some((entry) => entry.status !== "PASS") || results.some((entry) => blockedIds.has(entry.id))) return { status: "INCOMPLETE", exitCode: 1, reason: "One or more extended KYC cases did not pass or remains specification-blocked" };
  return { status: "PASS", exitCode: 0, reason: "All extended KYC cases passed" };
}

export async function runConcurrentDecisionOrchestration({ first, second, barrierTimeoutMs = 5000 } = {}) {
  if (typeof first !== "function" || typeof second !== "function") throw new Error("Two independent transaction functions are required");
  const barrier = createBarrier(2, barrierTimeoutMs);
  const outcomes = await Promise.allSettled([first(barrier), second(barrier)]);
  if (outcomes.some((entry) => entry.status === "rejected" && /timeout/i.test(entry.reason?.message || ""))) {
    return { status: "BLOCKED", outcomes, reason: "Concurrency barrier timeout" };
  }
  return { status: "OBSERVED", outcomes };
}
