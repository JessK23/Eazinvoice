export async function verifyDisposableDatabaseMarker(query, expectedMarker) {
  if (typeof query !== "function") throw new Error("Database marker query is required.");
  if (!expectedMarker) throw new Error("Disposable PostgreSQL database marker is missing.");
  const result = await query("select marker from eazinvoice_e2e_run_marker where marker_id = 'current'");
  if (result?.rowCount !== 1 || String(result.rows?.[0]?.marker || "") !== String(expectedMarker)) {
    throw new Error("Disposable PostgreSQL database identity marker mismatch.");
  }
  return true;
}
