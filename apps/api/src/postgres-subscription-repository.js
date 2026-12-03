import crypto from "node:crypto";

const text = (value, fallback = "") => value === undefined || value === null ? fallback : String(value);
const json = (value) => JSON.stringify(value && typeof value === "object" ? value : {});

export function normalizePostgresSubscription(row) {
  if (!row) return null;
  const record = row.record && typeof row.record === "object" ? row.record : {};
  const date = (value) => value ? new Date(value).toISOString() : "";
  return { ...record, id: row.id, userId: row.user_id, companyId: record.companyId || record.company_id || null,
    subscriberType: record.subscriberType || "individual", subscriberName: record.subscriberName || "",
    plan: row.plan || "free", status: row.status || "active", amount: Number(row.amount || 0),
    monthlyAmount: Number(row.monthly_amount || 0), annualAmount: Number(row.annual_amount || 0), currency: record.currency || "INR",
    billingCycle: row.billing_cycle || "yearly", gateway: row.gateway || "", gatewayOrderId: row.gateway_order_id || "",
    gatewayPaymentId: row.gateway_payment_id || "", startedAt: date(row.starts_at), expiresAt: date(row.expires_at),
    createdAt: date(row.created_at), updatedAt: date(row.updated_at) };
}

function requireVerifiedPayment(input) {
  if (input?.verifiedPayment !== true || input?.provider !== "razorpay") throw new Error("Verified provider payment is required before subscription mutation.");
  if (!input.userId || !input.gatewayOrderId || !input.gatewayPaymentId) throw new Error("Verified payment is missing an immutable subscription identity.");
}

export function createPostgresSubscriptionRepository({ transaction }) {
  if (typeof transaction !== "function") throw new TypeError("A transaction function is required.");
  return {
    async findById(id) { return transaction(async (client) => normalizePostgresSubscription((await client.query("select * from eazinvoice_subscriptions where id = $1", [id])).rows[0])); },
    async findByGatewayReference(reference) { return transaction(async (client) => normalizePostgresSubscription((await client.query("select * from eazinvoice_subscriptions where gateway_order_id = $1 or gateway_payment_id = $2 order by created_at asc limit 1", [text(reference?.gatewayOrderId), text(reference?.gatewayPaymentId)])).rows[0])); },
    async createLifecycle(input) {
      if (!input?.userId) throw new Error("Subscription identity is required.");
      const id = text(input.id, `sub_${crypto.randomUUID()}`);
      return transaction(async (client) => normalizePostgresSubscription((await client.query("insert into eazinvoice_subscriptions (id,user_id,plan,status,amount,monthly_amount,annual_amount,billing_cycle,gateway,starts_at,expires_at,record) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::timestamptz,$11::timestamptz,$12::jsonb) returning *", [id,input.userId,text(input.plan,"free").toLowerCase(),text(input.status,"active"),Number(input.amount||0),Number(input.monthlyAmount||0),Number(input.annualAmount??input.amount??0),text(input.billingCycle,"yearly"),text(input.gateway),input.startsAt||input.startedAt||null,input.expiresAt||null,json(input)])).rows[0]));
    },
    async applyVerifiedPayment(input) {
      requireVerifiedPayment(input);
      return transaction(async (client) => {
        const existing = await client.query("select * from eazinvoice_subscriptions where gateway_order_id = $1 or gateway_payment_id = $2 for update", [input.gatewayOrderId,input.gatewayPaymentId]);
        if (existing.rows.length > 1) throw new Error("Conflicting provider references match multiple subscriptions.");
        if (existing.rows[0]) return { subscription: normalizePostgresSubscription(existing.rows[0]), duplicate: true };
        const id = text(input.id, `sub_${crypto.randomUUID()}`); const record = { ...input }; delete record.verifiedPayment; delete record.provider;
        const result = await client.query("insert into eazinvoice_subscriptions (id,user_id,plan,status,amount,monthly_amount,annual_amount,billing_cycle,gateway,gateway_order_id,gateway_payment_id,starts_at,expires_at,record) values ($1,$2,$3,'active',$4,$5,$6,$7,'razorpay',$8,$9,now(),$10::timestamptz,$11::jsonb) returning *", [id,input.userId,text(input.plan,"free").toLowerCase(),Number(input.amount||0),Number(input.monthlyAmount||0),Number(input.annualAmount??input.amount??0),text(input.billingCycle,"yearly"),input.gatewayOrderId,input.gatewayPaymentId,input.expiresAt||null,json(record)]);
        return { subscription: normalizePostgresSubscription(result.rows[0]), duplicate: false };
      });
    },
    async applyVerifiedPaymentWithEvent(input, event) {
      requireVerifiedPayment(input);
      if (!event?.providerEventId) throw new Error("Provider event identity is required.");
      return transaction(async (client) => {
        const eventInsert = await client.query(
          `insert into eazinvoice_provider_events
             (id, provider, provider_event_id, business_id, subscription_id, provider_order_id,
              provider_payment_id, event_type, verification_status, processing_status, metadata)
           values ($1,$2,$3,$4,$5,$6,$7,$8,'verified','processing',$9::jsonb)
           on conflict (provider, provider_event_id) do nothing returning *`,
          [event.id || `${event.provider}_${event.providerEventId}`, event.provider || "razorpay", event.providerEventId,
            input.companyId || null, input.id || null, input.gatewayOrderId, input.gatewayPaymentId,
            event.eventType || "payment.captured", JSON.stringify(event.metadata || {})],
        );
        if (!eventInsert.rows[0]) {
          const existing = await client.query("select * from eazinvoice_provider_events where provider = $1 and provider_event_id = $2 for update", [event.provider || "razorpay", event.providerEventId]);
          if (existing.rows[0]?.processing_status === "applied") return { duplicate: true, subscription: null };
          throw new Error("Provider event is already being processed or is in a conflicting state.");
        }
        const existingPayment = await client.query("select * from eazinvoice_subscriptions where gateway_order_id = $1 or gateway_payment_id = $2 for update", [input.gatewayOrderId, input.gatewayPaymentId]);
        if (existingPayment.rows.length > 1) throw new Error("Conflicting provider references match multiple subscriptions.");
        const subscription = existingPayment.rows[0]
          ? normalizePostgresSubscription(existingPayment.rows[0])
          : normalizePostgresSubscription((await client.query(
            `insert into eazinvoice_subscriptions
              (id,user_id,plan,status,amount,monthly_amount,annual_amount,billing_cycle,gateway,gateway_order_id,gateway_payment_id,starts_at,expires_at,record)
             values ($1,$2,$3,'active',$4,$5,$6,$7,'razorpay',$8,$9,now(),$10::timestamptz,$11::jsonb) returning *`,
            [text(input.id, `sub_${crypto.randomUUID()}`), input.userId, text(input.plan, "free").toLowerCase(), Number(input.amount || 0), Number(input.monthlyAmount || 0), Number(input.annualAmount ?? input.amount ?? 0), text(input.billingCycle, "yearly"), input.gatewayOrderId, input.gatewayPaymentId, input.expiresAt || null, json(input)],
          )).rows[0]);
        await client.query("update eazinvoice_provider_events set subscription_id = $1, processing_status = 'applied', applied_transition = 'subscription.activated', processed_at = now() where provider = $2 and provider_event_id = $3", [subscription.id, event.provider || "razorpay", event.providerEventId]);
        return { duplicate: false, subscription };
      });
    },
    async expireOne(id, now = new Date().toISOString(), { reconciliationReady = false } = {}) {
      if (!reconciliationReady) throw new Error("Subscription historical reconciliation is not ready.");
      return transaction(async (client) => {
        const locked = await client.query("select * from eazinvoice_subscriptions where id = $1 for update", [id]);
        if (!locked.rows[0]) return { changed: false, reason: "missing" };
        const current = normalizePostgresSubscription(locked.rows[0]);
        if (!["active","trial","payment_pending"].includes(current.status)) return { changed: false, reason: "not-expirable", subscription: current };
        if (!current.expiresAt || new Date(current.expiresAt) > new Date(now)) return { changed: false, reason: "not-due", subscription: current };
        const result = await client.query("update eazinvoice_subscriptions set status = 'expired', record = record || $2::jsonb, updated_at = now() where id = $1 and status in ('active','trial','payment_pending') and expires_at is not null and expires_at <= $3::timestamptz returning *", [id,JSON.stringify({expiredAt:now,expirySource:"scheduled"}),now]);
        return { changed: result.rowCount === 1, subscription: normalizePostgresSubscription(result.rows[0] || locked.rows[0]) };
      });
    },
    async updateLifecycle(id, updates = {}) {
      const allowed = ["status","expiresAt","renewalCount","cancelledAt","cancellationReason","renewedAt"];
      const patch = Object.fromEntries(allowed.filter((key) => updates[key] !== undefined).map((key) => [key,updates[key]]));
      return transaction(async (client) => {
        const locked = await client.query("select * from eazinvoice_subscriptions where id = $1 for update", [id]); if (!locked.rows[0]) return null;
        const result = await client.query("update eazinvoice_subscriptions set status = coalesce($2,status), expires_at = coalesce($3::timestamptz,expires_at), record = $4::jsonb, updated_at = now() where id = $1 returning *", [id,updates.status??null,updates.expiresAt??null,json({...(locked.rows[0].record||{}),...patch})]);
        return normalizePostgresSubscription(result.rows[0]);
      });
    },
  };
}
