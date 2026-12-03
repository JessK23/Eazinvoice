import crypto from "node:crypto";
import { withPostgresConnection } from "./postgres.js";

function required(value, label) {
  const normalized = String(value || "").trim();
  if (!normalized) throw new Error(`${label} is required.`);
  return normalized;
}

function fingerprint(input) {
  return crypto.createHash("sha256").update(JSON.stringify({
    name: input.name,
    legalName: input.legalName || "",
    registrationCategory: input.registrationCategory || "company",
    subscriptionTier: input.subscriptionTier || "free",
    financialYear: input.financialYear || "2026-27",
    startDate: input.startDate || "2026-04-01",
    endDate: input.endDate || "2027-03-31",
  })).digest("hex");
}

export function createPostgresCompanyProvisioner({ connectionString, expectedDatabaseName, expectedRole = "eazinvoice_provisioner", connectionRunner = withPostgresConnection } = {}) {
  const configuredConnection = String(connectionString || "").trim();
  if (!configuredConnection) throw new Error("A dedicated PostgreSQL provisioning connection is required.");
  const approvedDatabaseName = required(expectedDatabaseName, "Approved provisioning database identity");
  if (expectedRole !== "eazinvoice_provisioner") throw new Error("Provisioning requires the dedicated PostgreSQL provisioner role.");

  return {
    async provisionCompany(input = {}) {
      const actorUserId = required(input.verifiedActorUserId, "Verified provisioning actor");
      if (input.actorUserId !== undefined && String(input.actorUserId) !== actorUserId) throw new Error("Provisioning actor identity mismatch.");
      if (input.ownerUserId !== undefined && String(input.ownerUserId) !== actorUserId) throw new Error("Provisioning owner must match the verified actor.");
      const name = required(input.name, "Company name");
      const idempotencyKey = required(input.idempotencyKey || `company:${actorUserId}:${crypto.randomUUID()}`, "Idempotency key");
      const registrationCategory = String(input.registrationCategory || "company").trim().toLowerCase();
      const subscriptionTier = String(input.subscriptionTier || "free").trim().toLowerCase();
      if (!["individual", "company", "group"].includes(registrationCategory)) throw new Error("Unsupported registration category.");
      if (!/^[a-z0-9][a-z0-9._:-]{7,190}$/i.test(idempotencyKey)) throw new Error("Invalid provisioning idempotency key.");

      const request = {
        idempotencyKey,
        requestFingerprint: fingerprint({ ...input, name, registrationCategory, subscriptionTier }),
        actorUserId,
        registrationCategory,
        subscriptionTier,
        name,
        legalName: String(input.legalName || name).trim(),
        financialYear: String(input.financialYear || "2026-27").trim(),
        startDate: String(input.startDate || "2026-04-01").trim(),
        endDate: String(input.endDate || "2027-03-31").trim(),
      };

      return connectionRunner(configuredConnection, async (client) => {
        const identity = await client.query("select current_database() as database_name, current_user as user_name");
        if (identity.rows[0]?.database_name !== approvedDatabaseName || identity.rows[0]?.user_name !== expectedRole) {
          throw new Error("Provisioning database identity does not match the approved restricted target.");
        }
        const result = await client.query(
          `select * from public.eazinvoice_bootstrap_company($1,$2,$3,$4,$5,$6,$7,$8,$9::date,$10::date)`,
          [request.idempotencyKey, request.requestFingerprint, request.actorUserId, request.registrationCategory,
            request.subscriptionTier, request.name, request.legalName, request.financialYear, request.startDate, request.endDate],
        );
        const row = result.rows[0];
        if (!row?.business_id || !row?.provisioning_id) throw new Error("Company provisioning did not return a canonical identity.");
        const state = await client.query(
          "select state from public.eazinvoice_company_provisionings where provisioning_id = $1 and business_id = $2",
          [row.provisioning_id, row.business_id],
        );
        if (state.rows[0]?.state !== "active") throw new Error("Company provisioning did not reach active state.");
        return {
          id: row.business_id,
          businessId: row.business_id,
          ownerUserId: request.actorUserId,
          name: request.name,
          legalName: request.legalName,
          status: "active",
          provisioningId: row.provisioning_id,
        };
      });
    },
  };
}
