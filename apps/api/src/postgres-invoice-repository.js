const MONEY_FIELDS = ["subtotal", "discount", "taxAmount", "total", "paidAmount", "balanceAmount"];

function required(value, name) {
  const result = String(value || "").trim();
  if (!result) throw new Error(`${name} is required.`);
  return result;
}

function amount(value, name) {
  const result = Number(value ?? 0);
  if (!Number.isFinite(result) || result < 0) throw new Error(`${name} must be a non-negative number.`);
  return result;
}

function rowToInvoice(row) {
  if (!row) return null;
  const record = row.record && typeof row.record === "object" ? row.record : {};
  return {
    ...record,
    id: row.id,
    ownerUserId: row.owner_user_id,
    businessId: row.company_id,
    customerId: row.customer_id,
    invoiceNumber: row.invoice_number,
    invoiceDate: row.invoice_date,
    dueDate: row.due_date,
    currency: row.currency,
    status: row.status,
    paymentStatus: row.payment_status,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    taxAmount: Number(row.tax_amount),
    total: Number(row.total),
    paidAmount: Number(row.paid_amount),
    balanceAmount: Number(row.balance_amount),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function contextFor(input, permission) {
  const businessId = required(input.businessId || input.companyId, "businessId");
  const actorUserId = required(input.actorUserId || input.userId, "actorUserId");
  return { businessId, actorUserId, permission };
}

export function createPostgresInvoiceRepository({ companyDataPlane } = {}) {
  if (!companyDataPlane || typeof companyDataPlane.transaction !== "function") {
    throw new Error("PostgreSQL invoice repository requires the restricted company data plane.");
  }

  return Object.freeze({
    async list({ businessId, actorUserId, archived = "" } = {}) {
      const context = contextFor({ businessId, actorUserId }, "accounting:read");
      return companyDataPlane.transaction(context, async (client, scoped) => {
        const mode = String(archived || "").toLowerCase();
        const clauses = ["company_id = $1"];
        const values = [scoped.businessId];
        if (mode !== "all" && mode !== "true" && mode !== "only") clauses.push("coalesce((record->>'archivedAt')::boolean, false) = false");
        if (mode === "true" || mode === "only") clauses.push("coalesce((record->>'archivedAt')::boolean, false) = true");
        const result = await client.query(`select * from public.eazinvoice_invoices where ${clauses.join(" and ")} order by invoice_date desc nulls last, created_at desc`, values);
        return result.rows.map(rowToInvoice);
      });
    },

    async get({ id, businessId, actorUserId } = {}) {
      const invoiceId = required(id, "invoiceId");
      const context = contextFor({ businessId, actorUserId }, "accounting:read");
      return companyDataPlane.transaction(context, async (client, scoped) => {
        const result = await client.query("select * from public.eazinvoice_invoices where id = $1 and company_id = $2", [invoiceId, scoped.businessId]);
        return rowToInvoice(result.rows[0]);
      });
    },

    async create(input = {}) {
      const context = contextFor(input, "accounting:write");
      const id = required(input.id, "invoiceId");
      const total = amount(input.total, "total");
      const values = [id, context.actorUserId, context.businessId, input.customerId || null, input.invoiceNumber || null, input.invoiceDate || null, input.dueDate || null, input.currency || "INR", input.status || "draft", input.paymentStatus || "unpaid", amount(input.subtotal, "subtotal"), amount(input.discount, "discount"), amount(input.taxAmount, "taxAmount"), total, 0, total, JSON.stringify(input.record && typeof input.record === "object" ? input.record : {})];
      return companyDataPlane.transaction(context, async (client, scoped) => {
        if (input.customerId) {
          const customer = await client.query("select 1 from public.eazinvoice_customers where id = $1 and company_id = $2", [input.customerId, scoped.businessId]);
          if (!customer.rowCount) throw new Error("Customer does not belong to this company.");
        }
        if (input.invoiceNumber) {
          const duplicate = await client.query("select 1 from public.eazinvoice_invoices where company_id = $1 and invoice_number = $2 limit 1", [scoped.businessId, input.invoiceNumber]);
          if (duplicate.rowCount) throw new Error("Invoice number already exists for this company.");
        }
        const result = await client.query("insert into public.eazinvoice_invoices (id, owner_user_id, company_id, customer_id, invoice_number, invoice_date, due_date, currency, status, payment_status, subtotal, discount, tax_amount, total, paid_amount, balance_amount, record) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb) returning *", values);
        return rowToInvoice(result.rows[0]);
      });
    },

    async update({ id, businessId, actorUserId, updates = {} } = {}) {
      const invoiceId = required(id, "invoiceId");
      const context = contextFor({ businessId, actorUserId }, "accounting:write");
      const allowed = ["customerId", "invoiceDate", "dueDate", "currency", "status", "paymentStatus", ...MONEY_FIELDS];
      const entries = allowed.filter((key) => Object.prototype.hasOwnProperty.call(updates, key));
      if (!entries.length) throw new Error("No invoice fields were supplied for update.");
      const columns = entries.map((key) => `${key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)} = $${entries.indexOf(key) + 1}`);
      const values = entries.map((key) => MONEY_FIELDS.includes(key) ? amount(updates[key], key) : updates[key]);
      return companyDataPlane.transaction(context, async (client, scoped) => {
        if (updates.customerId) {
          const customer = await client.query("select 1 from public.eazinvoice_customers where id = $1 and company_id = $2", [updates.customerId, scoped.businessId]);
          if (!customer.rowCount) throw new Error("Customer does not belong to this company.");
        }
        values.push(invoiceId, scoped.businessId);
        const result = await client.query(`update public.eazinvoice_invoices set ${columns.join(", ")}, updated_at = now() where id = $${values.length - 1} and company_id = $${values.length} returning *`, values);
        return rowToInvoice(result.rows[0]);
      });
    },

    async outstanding({ id, businessId, actorUserId } = {}) {
      const invoice = await this.get({ id, businessId, actorUserId });
      return invoice ? invoice.balanceAmount : null;
    },
  });
}
