export function createPostgresProviderEventRepository({ transaction }) {
  if (typeof transaction !== "function") throw new TypeError("A transaction function is required.");
  return {
    async recordOutcome(input) {
      if (!input?.provider || !input.providerEventId) throw new Error("Durable provider event identity is required.");
      return transaction(async (client) => {
        const inserted = await client.query(
          `insert into eazinvoice_provider_events
             (id, provider, provider_event_id, business_id, subscription_id, provider_order_id,
              provider_payment_id, event_type, verification_status, processing_status, transition_outcome, reason_code, provider_occurred_at, metadata)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::timestamptz,$14::jsonb)
           on conflict (provider, provider_event_id) do nothing returning *`,
          [input.id || `${input.provider}_${input.providerEventId}`, input.provider, input.providerEventId,
            input.businessId || null, input.subscriptionId || null, input.providerOrderId || null, input.providerPaymentId || null,
            input.eventType || "unknown", input.verificationStatus || "verified", input.processingStatus || "recorded",
            input.outcome || "pending", input.reasonCode || null, input.providerOccurredAt || null, JSON.stringify(input.metadata || {})],
        );
        if (inserted.rows[0]) return { inserted: true, event: inserted.rows[0] };
        const existing = await client.query("select * from eazinvoice_provider_events where provider = $1 and provider_event_id = $2 for update", [input.provider, input.providerEventId]);
        return { inserted: false, duplicate: true, event: existing.rows[0] || null };
      });
    },
    async recordVerifiedEvent(input) {
      if (!input?.provider || !input.providerEventId) throw new Error("Durable provider event identity is required.");
      return transaction(async (client) => {
        const result = await client.query(
          `insert into eazinvoice_provider_events
             (id, provider, provider_event_id, business_id, subscription_id, provider_order_id,
              provider_payment_id, event_type, verification_status, processing_status, metadata)
           values ($1,$2,$3,$4,$5,$6,$7,$8,'verified','received',$9::jsonb)
           on conflict (provider, provider_event_id) do nothing
           returning *`,
          [input.id || `${input.provider}_${input.providerEventId}`, input.provider, input.providerEventId,
            input.businessId || null, input.subscriptionId || null, input.providerOrderId || null,
            input.providerPaymentId || null, input.eventType || "unknown", JSON.stringify(input.metadata || {})],
        );
        if (result.rows[0]) return { inserted: true, event: result.rows[0] };
        const existing = await client.query("select * from eazinvoice_provider_events where provider = $1 and provider_event_id = $2 for update", [input.provider, input.providerEventId]);
        return { inserted: false, duplicate: true, event: existing.rows[0] || null };
      });
    },
  };
}
