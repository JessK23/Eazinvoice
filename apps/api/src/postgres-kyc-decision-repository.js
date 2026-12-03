function required(value, label) {
  const text = String(value ?? "").trim();
  if (!text) throw new Error(`${label} is required`);
  return text;
}

export function createPostgresKycDecisionRepository({ pool, expectedRole = "eazinvoice_kyc_writer" } = {}) {
  if (!pool || typeof pool.connect !== "function") throw new Error("KYC decision repository requires an explicit pool");
  const role = required(expectedRole, "expected KYC writer role");

  async function commitDecision(record) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const identity = await client.query("SELECT current_user, session_user");
      const row = identity.rows[0] || {};
      if (row.current_user !== role || row.session_user !== role) throw new Error("KYC writer identity verification failed");
      const inserted = await client.query(
        `SELECT * FROM public.eazinvoice_commit_kyc_decision($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [record.decisionId, record.caseId, record.businessId, record.subjectUserId, record.decision,
          record.reason, record.supersedesDecisionId, record.verificationMethod, record.trustedSource,
          record.reviewerUserId, record.providerIdentity, record.evidenceReference, record.consentReference,
          record.decidedAt],
      );
      if (inserted.rowCount === 0) {
        throw new Error("KYC decision function returned no result");
      }
      await client.query("COMMIT");
      return { ...inserted.rows[0], decisionId: inserted.rows[0].result_id, idempotent: inserted.rows[0].idempotent === true };
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
      throw error;
    } finally { client.release(); }
  }

  async function resolveCase({ businessId, subjectUserId }) {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `SELECT id FROM public.kyc_verification_cases
         WHERE business_id = $1 AND user_id = $2
         ORDER BY updated_at DESC, id DESC`,
        [required(businessId, "business id"), required(subjectUserId, "subject user id")],
      );
      if (result.rowCount !== 1) throw new Error(result.rowCount === 0 ? "Trusted verification case not found" : "Ambiguous trusted verification case");
      return result.rows[0].id;
    } finally { client.release(); }
  }

  async function getEffectiveVerification({ businessId, subjectUserId }) {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `SELECT d.id, d.business_id, d.user_id, d.decision, d.verification_method,
                d.trusted_source, d.evidence_reference, d.consent_reference, d.decided_at
         FROM public.kyc_effective_decisions e
         JOIN public.kyc_decisions d ON d.id = e.decision_id
         WHERE e.business_id = $1 AND e.user_id = $2
         ORDER BY d.decided_at DESC, d.id DESC LIMIT 1`,
        [required(businessId, "business id"), required(subjectUserId, "subject user id")],
      );
      const row = result.rows[0];
      if (!row || !["approved"].includes(row.decision)) return null;
      if (row.verification_method === "online_provider" && (!row.evidence_reference || !row.consent_reference)) return null;
      return row;
    } finally { client.release(); }
  }

  return Object.freeze({ commitDecision, resolveCase, getEffectiveVerification });
}
