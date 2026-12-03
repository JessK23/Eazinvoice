function asCount(value, label) {
  const count = Number(value);
  if (!Number.isInteger(count) || count < 0) throw new Error(`${label} must be a non-negative integer.`);
  return count;
}

function stableBaselineToken(baseline = {}) {
  const normalize = (value) => {
    if (Array.isArray(value)) return value.map(normalize);
    if (!value || typeof value !== "object") return value;
    return Object.keys(value).sort().reduce((result, key) => {
      result[key] = normalize(value[key]);
      return result;
    }, {});
  };
  return JSON.stringify(normalize(baseline));
}

export function derivePostgresWriteBudget({
  baseline,
  refreshes,
  directEffects = [],
  requiredPaths = [],
} = {}) {
  if (!baseline || typeof baseline !== "object") throw new Error("A verified baseline is required.");
  if (!Array.isArray(refreshes) || !refreshes.length) throw new Error("At least one bounded projection refresh is required.");
  if (!Array.isArray(requiredPaths) || requiredPaths.some((path) => !String(path || "").trim())) {
    throw new Error("Every mutation path must be explicitly named.");
  }
  const baselineCounts = baseline.tableCounts;
  if (!baselineCounts || typeof baselineCounts !== "object") throw new Error("Verified baseline table counts are required.");

  const boundedPaths = new Set();
  let total = 0;
  const refreshBreakdown = refreshes.map((refresh, index) => {
    if (!refresh || refresh.known !== true) throw new Error(`Projection refresh ${index + 1} is not bounded.`);
    if (!String(refresh.name || "").trim()) throw new Error(`Projection refresh ${index + 1} must name its mutation path.`);
    boundedPaths.add(refresh.name);
    if (!refresh.beforeTableCounts || typeof refresh.beforeTableCounts !== "object") {
      throw new Error(`Projection refresh ${index + 1} is missing pre-refresh table counts.`);
    }
    if (!refresh.projectedTableCounts || typeof refresh.projectedTableCounts !== "object") {
      throw new Error(`Projection refresh ${index + 1} is missing projected table counts.`);
    }
    if (index === 0 && stableBaselineToken(refresh.beforeTableCounts) !== stableBaselineToken(baselineCounts)) {
      throw new Error("The first projection refresh baseline does not match the verified baseline.");
    }
    const tables = new Set([
      ...Object.keys(refresh.beforeTableCounts),
      ...Object.keys(refresh.projectedTableCounts),
    ]);
    let rows = 0;
    const tableBreakdown = {};
    for (const table of tables) {
      const before = asCount(refresh.beforeTableCounts[table] ?? 0, `Pre-refresh count for ${table}`);
      const after = asCount(refresh.projectedTableCounts[table] ?? 0, `Projected count for ${table}`);
      const affected = before + after;
      tableBreakdown[table] = { before, after, affected };
      rows += affected;
    }
    total += rows;
    return { name: refresh.name || `refresh_${index + 1}`, rows, tableBreakdown };
  });

  const directBreakdown = directEffects.map((effect, index) => {
    if (!effect || effect.known !== true) throw new Error(`Direct mutation ${index + 1} is not bounded.`);
    if (!String(effect.name || "").trim()) throw new Error(`Direct mutation ${index + 1} must name its mutation path.`);
    boundedPaths.add(effect.name);
    const rows = asCount(effect.maxAffectedRows, `Direct mutation ${index + 1} maximum`);
    total += rows;
    return { name: effect.name || `mutation_${index + 1}`, rows };
  });

  const missingPaths = requiredPaths.filter((path) => !boundedPaths.has(path));
  if (missingPaths.length) throw new Error(`Unbounded mutation path(s): ${missingPaths.join(", ")}`);

  return {
    maxTotalRows: total,
    baselineToken: stableBaselineToken(baseline),
    baseline,
    requiredPaths: [...requiredPaths],
    refreshBreakdown,
    directBreakdown,
    derivation: "sum over every bounded refresh of (its pre-refresh rows + projected rows), plus explicitly bounded direct effects",
  };
}

export function assertPostgresWriteBudgetBaseline(expectedToken, currentBaseline) {
  if (!expectedToken) throw new Error("A baseline token is required.");
  const actualToken = stableBaselineToken(currentBaseline);
  if (actualToken !== expectedToken) throw new Error("Postgres write-budget baseline changed before execution.");
  return true;
}

