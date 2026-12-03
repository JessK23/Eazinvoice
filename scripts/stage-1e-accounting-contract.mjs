export const STAGE_1E_ROUTE_COVERAGE = Object.freeze([
  ["POST", "/accounting/periods", "period-create"],
  ["POST", "/accounting/opening-balances", "opening-balance-post"],
  ["POST", "/accounting/journals", "journal-post"],
  ["GET", "/accounting/journals", "journal-retrieve"],
  ["GET", "/accounting/ledger-transactions", "ledger-retrieve"],
  ["GET", "/accounting/trial-balance", "trial-balance"],
  ["POST", "/accounting/journals/reverse", "journal-reversal"],
  ["GET", "/accounting/reconciliation", "accounting-reconciliation"],
]);

export const STAGE_1E_ROUTE_IDS = Object.freeze(STAGE_1E_ROUTE_COVERAGE.map(([, , caseId]) => caseId));
export const STAGE_1E_ASSERTION_IDS = Object.freeze([
  "company_a_journals", "company_b_journals_visible_to_a", "financial_events_with_journals",
  "journal_lines_balance", "period_persisted", "company_a_balanced", "orphan_events",
  "orphan_lines", "reversal_uniqueness", "duplicate_postings", "event_journal_linkage",
  "ledger_line_retrieval",
]);

export const STAGE_1E_FIXTURE_REQUIREMENTS = Object.freeze([
  "userA", "userB", "companyA", "companyB", "membershipA", "membershipB",
  "periodA", "periodB", "accountsA", "accountsB", "openingBalanceA", "openingBalanceB",
  "journalA", "journalB", "financialEventA", "financialEventB", "reversalCandidateA", "reconciliationA",
]);

export function validateStage1eCoverage({ routes = [], fixture = {} } = {}) {
  const routeKeys = new Set(routes.map((route) => `${route.method} ${route.path}`));
  const missingRoutes = STAGE_1E_ROUTE_COVERAGE.filter(([method, path]) => !routeKeys.has(`${method} ${path}`));
  const missingFixtures = STAGE_1E_FIXTURE_REQUIREMENTS.filter((key) => fixture[key] == null);
  if (missingRoutes.length || missingFixtures.length) {
    throw new Error(`Stage 1E coverage incomplete: routes=${missingRoutes.map((r) => `${r[0]} ${r[1]}`).join(",") || "none"}; fixtures=${missingFixtures.join(",") || "none"}`);
  }
  return { routes: STAGE_1E_ROUTE_COVERAGE.length, fixtures: STAGE_1E_FIXTURE_REQUIREMENTS.length };
}
