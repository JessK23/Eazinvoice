import { hashSessionToken } from "./session-store.js";
import { verifyDisposableDatabaseMarker } from "./e2e-bootstrap-guards.js";

export async function expireVerifiedSession({ query, begin, commit, rollback }, { marker, token, expectedUserId, expiresAt }) {
  if (typeof query !== "function" || typeof begin !== "function" || typeof commit !== "function" || typeof rollback !== "function") {
    throw new Error("A transactional database adapter is required.");
  }
  if (!token || !expectedUserId || !(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime())) {
    throw new Error("Expiry requires a token, expected user and valid expiry timestamp.");
  }
  await begin();
  try {
    await verifyDisposableDatabaseMarker((text) => query(text), marker);
    const result = await query(
      "select user_id, created_at, revoked_at, expires_at from eazinvoice_authoritative_sessions where session_id_hash=$1 for update",
      [hashSessionToken(token)],
    );
    if (result.rowCount !== 1) throw new Error("Exactly one authoritative session is required.");
    const row = result.rows[0];
    if (String(row.user_id) !== String(expectedUserId)) throw new Error("Authoritative session user mismatch.");
    if (row.revoked_at) throw new Error("Cannot expire a revoked session.");
    if (!(expiresAt > new Date(row.created_at))) throw new Error("Expiry timestamp violates session constraints.");
    const updated = await query(
      "update eazinvoice_authoritative_sessions set expires_at=$2 where session_id_hash=$1 and user_id=$3 and revoked_at is null returning session_id_hash",
      [hashSessionToken(token), expiresAt, String(expectedUserId)],
    );
    if (updated.rowCount !== 1) throw new Error("Exactly one authoritative session must be updated.");
    await commit();
    return true;
  } catch (error) {
    await rollback();
    throw error;
  }
}
