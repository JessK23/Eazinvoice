function required(value, label) {
  const text = String(value ?? "").trim();
  if (!text) throw new Error(`${label} is required`);
  return text;
}

function trustedContext(context = {}) {
  if (context.source !== "server-authorized" || !context.userId) throw new Error("Trusted KYC authorization context required");
  const actorType = String(context.actorType || "HUMAN").trim();
  if (!["HUMAN", "AUTOMATED_SERVICE"].includes(actorType)) throw new Error("Unsupported KYC actor type");
  return { userId: required(context.userId, "userId"), businessId: context.businessId ? required(context.businessId, "businessId") : null, actorType, actorId: required(context.actorId || context.userId, "actorId") };
}

const CURRENT_STATE_BY_DECISION = Object.freeze({
  approved: "verified",
  rejected: "rejected",
  exception_review: "exception_review",
  pending_review: "pending_review",
});

export function createKycPersistenceService({ pool, now = () => new Date().toISOString(), failureInjector = null, testCheckpoint = null } = {}) {
  if (!pool || typeof pool.connect !== "function") throw new Error("KYC persistence service requires a PostgreSQL pool");

  async function transaction(context, work) {
    const auth = trustedContext(context);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config($1, $2, true)", ["app.kyc_user_id", auth.userId]);
      await client.query("SELECT set_config($1, $2, true)", ["app.business_id", auth.businessId || ""]);
      if (typeof testCheckpoint === "function") await testCheckpoint("transaction-ready", auth);
      const result = await work(client, auth);
      if (typeof failureInjector === "function") failureInjector("before-commit");
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
      throw error;
    } finally { client.release(); }
  }

  return Object.freeze({
    transaction,
    createCase(context, input) {
      return transaction(context, async (client, auth) => {
        const id = required(input?.id, "case id");
        const type = required(input?.subscriberType || "individual", "subscriberType");
        const businessId = auth.businessId;
        const result = await client.query("INSERT INTO kyc_verification_cases (id, user_id, business_id, subscriber_type) VALUES ($1, $2, $3, $4) RETURNING id, user_id, business_id, state", [id, auth.userId, businessId, type]);
        return result.rows[0];
      });
    },
    getCase(context, caseId) {
      return transaction(context, async (client, auth) => {
        const result = await client.query("SELECT id, user_id, business_id, subscriber_type, state, current_verification_state, current_verification_reason, current_verification_updated_at, current_decision_id FROM kyc_verification_cases WHERE id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3)", [required(caseId, "case id"), auth.userId, auth.businessId]);
        return result.rows[0] || null;
      });
    },
    getCurrentVerificationState(context, caseId) {
      return transaction(context, async (client, auth) => {
        const result = await client.query("SELECT id, business_id, current_verification_state, current_verification_reason, current_verification_updated_at FROM kyc_verification_cases WHERE id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3)", [required(caseId, "case id"), auth.userId, auth.businessId]);
        return result.rows[0] || null;
      });
    },
    getCompanyVerificationSnapshot(context) {
      return transaction(context, async (client, auth) => {
        const result = await client.query(`
          SELECT c.id, c.business_id, c.current_verification_state,
            d.actor_type,
            EXISTS (
              SELECT 1 FROM kyc_evidence e
              WHERE e.case_id = c.id AND e.user_id = c.user_id
                AND ($2::text IS NULL OR e.business_id = $2)
                AND e.invalidated_at IS NULL
                AND (e.expires_at IS NULL OR e.expires_at > now())
            ) AS evidence_valid,
            EXISTS (
              SELECT 1 FROM kyc_consents co
              WHERE co.case_id = c.id AND co.user_id = c.user_id
                AND ($2::text IS NULL OR co.business_id = $2)
                AND co.withdrawn_at IS NULL
                AND (co.expires_at IS NULL OR co.expires_at > now())
            ) AS consent_valid
          FROM kyc_verification_cases c
          LEFT JOIN kyc_decisions d ON d.id = c.current_decision_id
          WHERE c.user_id = $1 AND ($2::text IS NULL OR c.business_id = $2)
          ORDER BY c.current_verification_updated_at DESC NULLS LAST, c.updated_at DESC NULLS LAST, c.id DESC
          LIMIT 1
        `, [auth.userId, auth.businessId]);
        const row = result.rows[0];
        if (!row) return null;
        return {
          businessId: row.business_id,
          currentState: row.current_verification_state,
          source: row.actor_type === "AUTOMATED_SERVICE" ? "online_provider" : "",
          evidenceValid: row.evidence_valid === true,
          consentValid: row.consent_valid === true,
          manualOverride: false,
          caseId: row.id,
        };
      });
    },
    getStepProgress(context, caseId) {
      return transaction(context, async (client, auth) => {
        const result = await client.query("SELECT evidence_type AS check_type, 'verified' AS outcome FROM kyc_evidence WHERE case_id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) AND invalidated_at IS NULL AND (expires_at IS NULL OR expires_at > now()) ORDER BY created_at ASC, id ASC", [required(caseId, "case id"), auth.userId, auth.businessId]);
        return result.rows;
      });
    },
    getDecisionHistory(context, caseId) {
      return transaction(context, async (client, auth) => {
        const result = await client.query("SELECT id, decision, reason_code, supersedes_id, created_at FROM kyc_decisions WHERE case_id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) ORDER BY created_at ASC, id ASC", [required(caseId, "case id"), auth.userId, auth.businessId]);
        return result.rows;
      });
    },
    recordConsent(context, input) {
      return transaction(context, async (client, auth) => {
        const result = await client.query("INSERT INTO kyc_consents (id, case_id, user_id, business_id, provider, purpose, version, granted_at, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id, case_id, expires_at, withdrawn_at", [required(input?.id, "consent id"), required(input?.caseId, "case id"), auth.userId, auth.businessId, required(input?.provider, "provider"), required(input?.purpose, "purpose"), required(input?.version, "version"), input?.grantedAt || now(), input?.expiresAt || null]);
        return result.rows[0];
      });
    },
    withdrawConsent(context, consentId) {
      return transaction(context, async (client, auth) => {
        const result = await client.query("UPDATE kyc_consents SET withdrawn_at = $1 WHERE id = $2 AND user_id = $3 AND ($4::text IS NULL OR business_id = $4) AND withdrawn_at IS NULL RETURNING id, withdrawn_at", [now(), required(consentId, "consent id"), auth.userId, auth.businessId]);
        if (!result.rows[0]) throw new Error("Consent not found or already withdrawn");
        return result.rows[0];
      });
    },
    recordProviderEvent(context, input) {
      return transaction(context, async (client, auth) => {
        if (typeof failureInjector === "function") failureInjector("before-provider-event");
        const result = await client.query("INSERT INTO kyc_provider_events (id, provider, external_event_id, case_id, user_id, business_id, event_hash, outcome) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (provider, external_event_id) DO NOTHING RETURNING id, outcome", [required(input?.id, "event id"), required(input?.provider, "provider"), required(input?.externalEventId, "external event id"), required(input?.caseId, "case id"), auth.userId, auth.businessId, required(input?.eventHash, "event hash"), required(input?.outcome, "outcome")]);
        if (result.rowCount === 1 && typeof failureInjector === "function") failureInjector("after-provider-event");
        return { accepted: result.rowCount === 1, event: result.rows[0] || null };
      });
    },
    processProviderEvent(context, input) {
      return transaction(context, async (client, auth) => {
        const caseId = required(input?.caseId, "case id");
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [caseId]);
        const locked = await client.query("SELECT id, state FROM kyc_verification_cases WHERE id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3)", [caseId, auth.userId, auth.businessId]);
        if (!locked.rows[0]) throw new Error("Authorized verification case not found");
        if (["approved", "rejected", "exception_review", "expired", "cancelled"].includes(locked.rows[0].state)) return { accepted: false, status: "case_closed" };
        const consent = await client.query("SELECT id FROM kyc_consents WHERE case_id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) AND provider = $4 AND purpose = $5 AND withdrawn_at IS NULL AND (expires_at IS NULL OR expires_at > now()) ORDER BY granted_at DESC, id DESC LIMIT 1 FOR UPDATE", [caseId, auth.userId, auth.businessId, required(input?.provider, "provider"), required(input?.purpose, "purpose")]);
        if (!consent.rows[0]) return { accepted: false, status: "consent_invalid" };
        const prior = await client.query("SELECT DISTINCT outcome FROM kyc_provider_events WHERE case_id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) AND provider = $4", [caseId, auth.userId, auth.businessId, input.provider]);
        const contradictory = prior.rows.some((row) => row.outcome && row.outcome !== input.outcome);
        const event = await client.query("INSERT INTO kyc_provider_events (id, provider, external_event_id, case_id, user_id, business_id, event_hash, outcome) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (provider, external_event_id) DO NOTHING RETURNING id", [required(input?.id, "event id"), input.provider, required(input?.externalEventId, "external event id"), caseId, auth.userId, auth.businessId, required(input?.eventHash, "event hash"), required(input?.outcome, "outcome")]);
        if (event.rowCount === 1 && typeof failureInjector === "function") failureInjector("after-provider-event");
        if (contradictory) return { accepted: event.rowCount === 1, status: "exception_review", decisionSafe: true };
        if (prior.rows.length > 0 && !input.sequence) return { accepted: event.rowCount === 1, status: "ambiguous_order", decisionSafe: true };
        return { accepted: event.rowCount === 1, status: event.rowCount === 1 ? "recorded" : "duplicate", decisionSafe: !contradictory };
      });
    },
    recordEvidence(context, input) {
      return transaction(context, async (client, auth) => {
        if (typeof failureInjector === "function") failureInjector("before-evidence-write");
        const result = await client.query("INSERT INTO kyc_evidence (id, case_id, user_id, business_id, provider, evidence_type, evidence_hash, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, expires_at", [required(input?.id, "evidence id"), required(input?.caseId, "case id"), auth.userId, auth.businessId, required(input?.provider, "provider"), required(input?.evidenceType, "evidence type"), required(input?.evidenceHash, "evidence hash"), input?.expiresAt || null]);
        if (typeof failureInjector === "function") failureInjector("after-evidence-write");
        return result.rows[0];
      });
    },
    hasCurrentEvidence(context, caseId, evidenceType) {
      return transaction(context, async (client, auth) => {
        const result = await client.query("SELECT 1 FROM kyc_evidence WHERE case_id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) AND evidence_type = $4 AND invalidated_at IS NULL AND (expires_at IS NULL OR expires_at > now()) ORDER BY created_at DESC, id DESC LIMIT 1", [required(caseId, "case id"), auth.userId, auth.businessId, required(evidenceType, "evidence type")]);
        return Boolean(result.rows[0]);
      });
    },
    invalidateEvidence(context, evidenceId, reason) {
      return transaction(context, async (client, auth) => {
        if (typeof failureInjector === "function") failureInjector("before-evidence-invalidation");
        if (typeof testCheckpoint === "function") await testCheckpoint("before-invalidation-lock", auth);
        const evidence = await client.query("SELECT id, case_id, invalidated_at FROM kyc_evidence WHERE id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) FOR UPDATE", [required(evidenceId, "evidence id"), auth.userId, auth.businessId]);
        if (!evidence.rows[0] || evidence.rows[0].invalidated_at) throw new Error("Evidence not found, unauthorized or already invalidated");
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [evidence.rows[0].case_id]);
        const current = await client.query("SELECT current_verification_state FROM kyc_verification_cases WHERE id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) FOR UPDATE", [evidence.rows[0].case_id, auth.userId, auth.businessId]);
        const result = await client.query("UPDATE kyc_evidence SET invalidated_at = now(), invalidation_reason = $1 WHERE id = $2 RETURNING id, invalidated_at, invalidation_reason", [required(reason, "invalidation reason"), evidenceId]);
        if (!result.rows[0]) throw new Error("Evidence not found, unauthorized or already invalidated");
        if (typeof failureInjector === "function") failureInjector("after-evidence-invalidation");
        if (current.rows[0]?.current_verification_state === "verified") {
          await client.query("UPDATE kyc_verification_cases SET current_verification_state = 'reevaluation_required', current_verification_reason = $1, current_verification_updated_at = now(), updated_at = now() WHERE id = $2 AND user_id = $3 AND ($4::text IS NULL OR business_id = $4)", [required(reason, "invalidation reason"), evidence.rows[0].case_id, auth.userId, auth.businessId]);
          if (typeof failureInjector === "function") failureInjector("after-current-verification-update");
        }
        return result.rows[0];
      });
    },
    retentionEligible(context, evidenceId, now = Date.now()) {
      return transaction(context, async (client, auth) => {
        const result = await client.query("SELECT retention_deadline, retention_hold, invalidated_at FROM kyc_evidence WHERE id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3)", [required(evidenceId, "evidence id"), auth.userId, auth.businessId]);
        if (!result.rows[0]) return false;
        const row = result.rows[0];
        return Boolean(row.retention_deadline && !row.retention_hold && !row.invalidated_at && Date.parse(row.retention_deadline) <= now);
      });
    },
    appendDecision(context, input) {
      return transaction(context, async (client, auth) => {
        const result = await client.query("INSERT INTO kyc_decisions (id, case_id, user_id, business_id, decision, reason_code, supersedes_id, actor_type, actor_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id, decision, reason_code, supersedes_id, actor_type, actor_id", [required(input?.id, "decision id"), required(input?.caseId, "case id"), auth.userId, auth.businessId, required(input?.decision, "decision"), required(input?.reasonCode, "reason code"), input?.supersedesId || null, auth.actorType, auth.actorId]);
        return result.rows[0];
      });
    },
    finalizeDecision(context, input) {
      return transaction(context, async (client, auth) => {
        const caseId = required(input?.caseId, "case id");
        if (typeof failureInjector === "function") failureInjector("before-decision-insertion");
        if (typeof testCheckpoint === "function") await testCheckpoint("before-finalization-lock", auth);
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [caseId]);
        const current = await client.query("SELECT id, state FROM kyc_verification_cases WHERE id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3)", [caseId, auth.userId, auth.businessId]);
        if (!current.rows[0]) throw new Error("Authorized verification case not found");
        if (["approved", "rejected", "exception_review", "expired", "cancelled"].includes(current.rows[0].state)) return { accepted: false, status: "case_closed" };
        const consent = await client.query("SELECT id FROM kyc_consents WHERE case_id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) AND withdrawn_at IS NULL AND (expires_at IS NULL OR expires_at > now()) ORDER BY granted_at DESC, id DESC LIMIT 1", [caseId, auth.userId, auth.businessId]);
        if (!consent.rows[0]) return { accepted: false, status: "consent_invalid" };
        const conflicts = await client.query("SELECT COUNT(*)::int AS count FROM kyc_provider_events WHERE case_id = $1 AND outcome IN ('mismatch','not_found','unavailable','provider_error')", [caseId]);
        if (conflicts.rows[0].count > 0) return { accepted: false, status: "exception_review" };
        if (input.decision === "approved") {
          const evidence = await client.query("SELECT 1 FROM kyc_evidence WHERE case_id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) AND invalidated_at IS NULL AND (expires_at IS NULL OR expires_at > now()) LIMIT 1", [caseId, auth.userId, auth.businessId]);
          if (!evidence.rows[0]) return { accepted: false, status: "evidence_invalid" };
        }
        const result = await client.query("INSERT INTO kyc_decisions (id, case_id, user_id, business_id, decision, reason_code, supersedes_id, actor_type, actor_id, is_current) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true) RETURNING id, decision, actor_type, actor_id", [required(input?.id, "decision id"), caseId, auth.userId, auth.businessId, required(input?.decision, "decision"), required(input?.reasonCode, "reason code"), input?.supersedesId || null, auth.actorType, auth.actorId]);
        if (typeof failureInjector === "function") failureInjector("after-decision-insertion");
        const currentState = CURRENT_STATE_BY_DECISION[input.decision] || "pending_review";
        if (typeof failureInjector === "function") failureInjector("before-current-verification-update");
        if (typeof failureInjector === "function") failureInjector("before-case-state-update");
        await client.query("UPDATE kyc_verification_cases SET state = $1, current_verification_state = $2, current_verification_reason = $3, current_decision_id = $4, current_verification_updated_at = now(), updated_at = now() WHERE id = $5 AND user_id = $6 AND ($7::text IS NULL OR business_id = $7)", [input.decision, currentState, input.reasonCode, result.rows[0].id, caseId, auth.userId, auth.businessId]);
        if (typeof failureInjector === "function") failureInjector("after-current-verification-update");
        return { accepted: true, status: "finalized", decision: result.rows[0] };
      });
    },
    restoreVerified(context, input) {
      return transaction(context, async (client, auth) => {
        const caseId = required(input?.caseId, "case id");
        if (typeof testCheckpoint === "function") await testCheckpoint("before-restoration-lock", auth);
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [caseId]);
        const current = await client.query("SELECT id, current_verification_state FROM kyc_verification_cases WHERE id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) FOR UPDATE", [caseId, auth.userId, auth.businessId]);
        if (!current.rows[0]) throw new Error("Authorized verification case not found");
        if (current.rows[0].current_verification_state !== "reevaluation_required") return { accepted: false, status: "invalid_transition" };
        const consent = await client.query("SELECT id FROM kyc_consents WHERE case_id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) AND withdrawn_at IS NULL AND (expires_at IS NULL OR expires_at > now()) ORDER BY granted_at DESC, id DESC LIMIT 1", [caseId, auth.userId, auth.businessId]);
        if (!consent.rows[0]) return { accepted: false, status: "consent_invalid" };
        const evidence = await client.query("SELECT 1 FROM kyc_evidence WHERE case_id = $1 AND user_id = $2 AND ($3::text IS NULL OR business_id = $3) AND invalidated_at IS NULL AND (expires_at IS NULL OR expires_at > now()) LIMIT 1", [caseId, auth.userId, auth.businessId]);
        if (!evidence.rows[0]) return { accepted: false, status: "evidence_invalid" };
        const decisionId = required(input?.decisionId, "decision id");
        const decision = await client.query("INSERT INTO kyc_decisions (id, case_id, user_id, business_id, decision, reason_code, supersedes_id, actor_type, actor_id, is_current) VALUES ($1,$2,$3,$4,'approved',$5,$6,$7,$8,false) RETURNING id, decision, actor_type, actor_id", [decisionId, caseId, auth.userId, auth.businessId, required(input?.reasonCode, "reason code"), input?.supersedesId || null, auth.actorType, auth.actorId]);
        if (typeof failureInjector === "function") failureInjector("after-restoration-decision");
        if (typeof failureInjector === "function") failureInjector("before-restoration-current-state");
        await client.query("UPDATE kyc_verification_cases SET state = 'approved', current_verification_state = 'verified', current_verification_reason = $1, current_decision_id = $2, current_verification_updated_at = now(), updated_at = now() WHERE id = $3 AND user_id = $4 AND ($5::text IS NULL OR business_id = $5)", [input.reasonCode, decision.rows[0].id, caseId, auth.userId, auth.businessId]);
        if (typeof failureInjector === "function") failureInjector("after-restoration-current-state");
        return { accepted: true, status: "restored", decision: decision.rows[0] };
      });
    },
  });
}
