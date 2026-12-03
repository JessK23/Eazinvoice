import { createStore } from "./store.js";
import {
  buildPlanUsageDetails,
  FREE_PLAN_LIMITS,
  getActivePlanDefinition,
  getActiveSubscription,
  getFeatureRequirement,
  getPlanDefinition,
  hasPlanFeature,
  listPlans,
  resolvePlanUsageStatus,
} from "./plans.js";
import { describePersistence } from "./persistence.js";
import { describePostgresState } from "./postgres-state.js";
import { hasPostgresConfig, maskDatabaseUrl, validatePostgresSchema } from "./postgres.js";
import { validateProductionConfig } from "./production-config.js";
import {
  createJournalEntry,
  createLedgerAccount,
  getAccountingSummary,
  getBookEntries,
  getGstComplianceSummary,
  getJournalEntries,
  getLedgerAccountEntries,
  getLedgerAccounts,
} from "./postgres-accounting.js";
import { summarizePostgresReports } from "./postgres-reporting.js";
import {
  buildAgeingReport,
  buildFinancialReconciliation,
  buildFinancialReportBundle,
  buildGeneralLedger,
  buildGstSummary,
  buildPaymentSummary,
  buildPayablesAgeingReport,
  buildProfitLoss,
  buildPurchaseRegister,
  buildReceivablesReport,
  buildSalesReport,
  buildTrialBalance,
  buildVendorPayablesReport,
  buildVendorPaymentSummary,
  buildExpenseSummary,
  buildCreditNoteRegister,
  buildVendorCreditRegister,
  buildCustomerRefundRegister,
  buildVendorRefundRegister,
} from "./financial-reporting-service.js";
import { buildAiCommand } from "./ai-assistant.js";
import { runEazInvoiceAiAgent } from "./ai-agent.js";
import { tryBuildAiCommandWithLlm } from "./ai-llm.js";
import { shouldReevaluateVerifiedKyc } from "./kyc-materiality.js";
import {
  changeAccountingPeriodStatusPostgres,
  createOpeningBalanceSetPostgres,
  getAccountingPeriodReadinessPostgres,
  getOrCreateAccountingPeriodPostgres,
  listAccountingPeriodsPostgres,
  listOpeningBalanceSetsPostgres,
} from "./postgres-accounting-foundation.js";
import { listPostgresLedgerTransactions, reconcilePostgresAccounting, reversePostgresJournal } from "./postgres-accounting-integrity.js";
import { createPostgresInvoiceRepository } from "./postgres-invoice-repository.js";
import { createPostgresPaymentRepository } from "./postgres-payment-repository.js";
import { createPostgresPaymentReversalRepository } from "./postgres-payment-reversal-repository.js";
import { postCustomerCompensatingJournal } from "./postgres-accounting-journal-poster.js";
import { hasAuthoritativeOnlineKycVerification } from "./profile-requirements.js";

function normalizeUsageMonth(input) {
  const value = String(input || "").trim();
  return /^\d{4}-\d{2}$/.test(value) ? value : new Date().toISOString().slice(0, 7);
}

function nextMonthlyResetDate(month) {
  const [year, monthNumber] = normalizeUsageMonth(month).split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);
}

function summarizeAiLogs(logs) {
  return logs.reduce((summary, log) => {
    const intent = String(log.intent || "unknown").toLowerCase();
    const status = String(log.status || "unknown").toLowerCase();
    summary.total += 1;
    if (log.billable !== false) summary.billable += 1;
    summary.byIntent[intent] = (summary.byIntent[intent] || 0) + 1;
    summary.byStatus[status] = (summary.byStatus[status] || 0) + 1;
    return summary;
  }, { total: 0, billable: 0, byIntent: {}, byStatus: {} });
}

export function createApi(deps = {}) {
  const store = deps.store ?? createStore();
  const identityRepository = deps.identityRepository ?? null;
  const companyProvisioner = deps.companyProvisioner ?? null;
  const accountingEventRepository = deps.accountingEventRepository ?? null;
  const businessSettingsRepository = deps.businessSettingsRepository ?? null;
  const subscriptionRepository = deps.subscriptionRepository ?? null;
  const providerEventRepository = deps.providerEventRepository ?? null;
  const companyDataPlane = deps.companyDataPlane ?? null;
  const invoiceRepository = deps.invoiceRepository ?? (companyDataPlane ? createPostgresInvoiceRepository({ companyDataPlane }) : null);
  const paymentRepository = deps.paymentRepository ?? (companyDataPlane ? createPostgresPaymentRepository({ companyDataPlane }) : null);
  const accountingJournalPoster = deps.accountingJournalPoster ?? (companyDataPlane ? postCustomerCompensatingJournal : null);
  const paymentReversalRepository = deps.paymentReversalRepository ?? (companyDataPlane ? createPostgresPaymentReversalRepository({ companyDataPlane, postJournal: accountingJournalPoster }) : null);

  function settleMutation(result, onSuccess = (value) => value) {
    return result && typeof result.then === "function" ? result.then(onSuccess) : onSuccess(result);
  }

  function requireFinancialDataPlane(operation) {
    if (identityRepository) {
      const error = new Error(`${operation} is not yet migrated to the PostgreSQL company data plane.`);
      error.code = "FINANCIAL_DATA_PLANE_MIGRATION_REQUIRED";
      throw error;
    }
  }

  return {
    async resolveAuthenticatedUser(userId, fallbackUser = null) {
      if (!identityRepository) return fallbackUser || (userId ? store.getUserById(userId) : null);
      const authoritative = await identityRepository.findUserById(userId);
      if (!authoritative) return null;
      return {
        ...authoritative,
        ...(authoritative.record && typeof authoritative.record === "object" ? authoritative.record : {}),
        id: authoritative.id,
        email: authoritative.email || authoritative.canonical_email,
        accountStatus: authoritative.account_status || authoritative.accountStatus,
        isAdmin: authoritative.is_admin ?? authoritative.isAdmin,
      };
    },

    async findUserByEmail(email) {
      if (identityRepository?.findUserByEmail) return identityRepository.findUserByEmail(email);
      return store.getUserByEmail(email);
    },

    healthCheck() {
      return {
        ok: true,
        service: "eazinvoice-api",
      };
    },

    async readinessCheck() {
      const production = validateProductionConfig();
      const response = {
        ok: production.valid,
        service: "eazinvoice-api",
        environment: production.environment,
        storageMode: production.storageMode,
        productionSafe: production.valid,
        issues: production.issues.map((issue) => ({ code: issue.code })),
      };
      if (production.storageMode === "postgres" || hasPostgresConfig()) {
        try {
          const schema = await validatePostgresSchema();
          response.database = {
            configured: true,
            reachable: true,
            schemaCompatible: schema.compatible,
            requiredMigration: schema.requiredMigration,
          };
          if (!schema.compatible) {
            response.ok = false;
            response.productionSafe = false;
            response.issues.push({ code: "postgres_schema_incompatible" });
          }
        } catch {
          response.database = {
            configured: hasPostgresConfig(),
            reachable: false,
            schemaCompatible: false,
          };
          if (production.production || production.storageMode === "postgres") {
            response.ok = false;
            response.productionSafe = false;
            response.issues.push({ code: "postgres_unreachable" });
          }
        }
      } else {
        response.database = {
          configured: false,
          reachable: false,
          schemaCompatible: false,
        };
      }
      return response;
    },

    getFreePlanSummary(user, options = {}) {
      const selectedBusinessId = String(options.businessId || "").trim();
      const business = selectedBusinessId ? store.getBusinessById(selectedBusinessId) : null;
      const authoritativeVerified = Boolean(business && hasAuthoritativeOnlineKycVerification(business));
      const freeUsage = selectedBusinessId && business
        ? store.countFreePlanUsageForBusiness(selectedBusinessId)
        : null;
      const usage = user && !selectedBusinessId ? store.countUsageForUser(user) : (freeUsage || (user ? store.countUsageForUser(user) : store.countUsage()));
      if (freeUsage) usage.customers = freeUsage.activeCustomers;
      const subscriptions = user ? store.listSubscriptionsForUser(user.id) : [];
      const activeSubscription = getActiveSubscription(subscriptions);
      const previewPlan = options.previewPlan ? getPlanDefinition(options.previewPlan) : null;
      const activePlan = previewPlan || getActivePlanDefinition(subscriptions);
      const limits = activePlan.plan === "free" && selectedBusinessId
        ? (authoritativeVerified
          ? {
            ...activePlan.limits,
            customers: 100,
            finalizedInvoicesPerMonth: 25,
            finalizedPurchaseOrdersPerMonth: 25,
          }
          : {
            ...activePlan.limits,
            customers: 3,
            finalizedInvoicesTotal: 5,
            finalizedPurchaseOrdersTotal: 3,
          })
        : activePlan.limits;
      return {
        plan: activePlan.plan,
        label: activePlan.label,
        limits,
        features: activePlan.features,
        highlights: activePlan.highlights,
        subscription: activeSubscription,
        preview: previewPlan
          ? {
            enabled: true,
            plan: activePlan.plan,
            label: activePlan.label,
          }
          : {
            enabled: false,
        },
        catalog: listPlans(),
        usage,
        usageDetails: buildPlanUsageDetails(usage, limits),
        status: resolvePlanUsageStatus(usage, limits, { planLabel: activePlan.label }),
        verification: { authoritative: authoritativeVerified },
      };
    },

    listPlans() {
      return listPlans();
    },

    getPlanDefinition(plan) {
      return getPlanDefinition(plan);
    },

    getUserPlan(user, options = {}) {
      const summary = this.getFreePlanSummary(user, options);
      if (!options.planLimits) return summary;
      const limits = {
        ...summary.limits,
        ...options.planLimits,
      };
      return {
        ...summary,
        limits,
        usageDetails: buildPlanUsageDetails(summary.usage, limits),
        status: resolvePlanUsageStatus(summary.usage, limits, { planLabel: summary.label }),
      };
    },

    userCanUseFeature(user, feature, options = {}) {
      if (options.previewPlan) return hasPlanFeature(options.previewPlan, feature);
      const subscriptions = user ? store.listSubscriptionsForUser(user.id) : [];
      return hasPlanFeature(getActivePlanDefinition(subscriptions).plan, feature);
    },

    resolveWorkspaceFeatureUser(user, options = {}, permission = "read") {
      if (!options.businessId && (!options.workspaceOwnerUserId || options.workspaceOwnerUserId === user?.id)) return user;
      return this.resolveRecordsWorkspaceAccess(user, options, permission).owner;
    },

    requireFeature(user, feature, options = {}) {
      if (!this.userCanUseFeature(user, feature, options)) {
        throw new Error(getFeatureRequirement(feature).message);
      }
    },

    requireBusinessWorkspaceAccess(user, options = {}, permission = "read") {
      if (!user?.id) throw new Error("Authentication required");
      const ownerUserId = options.workspaceOwnerUserId || options.ownerUserId || user.id;
      const access = store.getBusinessWorkspaceAccess(user, ownerUserId, options.businessId || null);
      if (!access) throw new Error("Business workspace access denied");
      const owner = store.getUserById(access.ownerUserId);
      if (!owner) throw new Error("Business workspace owner not found");
      this.requireFeature(owner, "teamAccess", access.source === "owned" || access.source === "admin" ? options : {});
      if (!access.permissions?.[permission]) {
        throw new Error("This team role cannot perform this Business workspace action");
      }
      return {
        ...access,
        owner,
      };
    },

    resolveRecordsWorkspaceAccess(user, options = {}, permission = "read") {
      const ownerUserId = options.workspaceOwnerUserId || options.ownerUserId || user?.id || null;
      const business = options.businessId ? store.getBusinessById(options.businessId) : null;
      if (options.businessId && !business) {
        throw new Error("Business workspace access denied");
      }
      if (business && user?.role === "admin" && business.ownerUserId !== user.id) {
        throw new Error("Company membership is required for financial workspace access");
      }
      if (!user?.id) {
        return {
          ownerUserId: business?.ownerUserId || ownerUserId,
          businessId: business?.id || null,
          owner: business?.ownerUserId ? (store.getUserById(business.ownerUserId) || { id: business.ownerUserId }) : ownerUserId ? (store.getUserById(ownerUserId) || { id: ownerUserId }) : null,
          access: {
            ownerUserId: business?.ownerUserId || ownerUserId,
            businessId: business?.id || null,
            permissions: {
              read: true,
              writeRecords: true,
            },
            source: "system",
          },
        };
      }
      if (
        (!options.businessId && (ownerUserId === user.id || (user.role === "admin" && !options.workspaceOwnerUserId)))
        || (business && (business.ownerUserId === user.id || user.role === "admin"))
      ) {
        const owned = business || store.getBusinessById(user.id);
        return {
          ownerUserId: owned?.ownerUserId || user.id,
          businessId: owned?.id || null,
          owner: owned?.ownerUserId && owned.ownerUserId !== user.id ? (store.getUserById(owned.ownerUserId) || user) : user,
          access: {
            ownerUserId: owned?.ownerUserId || user.id,
            businessId: owned?.id || null,
            permissions: {
              read: true,
              writeRecords: true,
            },
            source: "owned",
          },
        };
      }
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: ownerUserId,
        businessId: options.businessId || null,
      }, permission);
      return {
        ownerUserId: access.ownerUserId,
        businessId: access.businessId || null,
        owner: access.owner,
        access,
      };
    },

    resolveAccountingWorkspace(user, options = {}, permission = "read") {
      const requestedBusinessId = options.businessId || options.companyId || null;
      if (!user?.id) {
        throw new Error("Authentication required for accounting access");
      }
      if (!requestedBusinessId) {
        throw new Error("An explicit company is required for accounting access");
      }
      const requestedBusiness = store.getBusinessById(requestedBusinessId);
      if (!requestedBusiness) {
        throw new Error("Business workspace access denied");
      }
      if (user.role === "admin" && requestedBusiness.ownerUserId !== user.id) {
        throw new Error("Company membership is required for accounting access");
      }
      if (identityRepository && !companyDataPlane) {
        throw new Error("PostgreSQL company data plane is required for accounting access");
      }
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        businessId: requestedBusinessId,
        // The owner identifier is a compatibility value for persistence only;
        // it must never select or authorize the accounting company.
        workspaceOwnerUserId: null,
      }, permission);
      if (workspace.access?.source === "admin") {
        throw new Error("Company membership is required for accounting access");
      }
      if (!workspace.businessId || (requestedBusinessId && workspace.businessId !== requestedBusinessId)) {
        throw new Error("Business workspace access denied");
      }
      return {
        ...workspace,
        options: {
          ...options,
          companyDataPlane,
          businessId: workspace.businessId,
          companyId: workspace.businessId,
          workspaceOwnerUserId: workspace.ownerUserId,
        },
      };
    },

    getUserPlanLimits(user, options = {}) {
      let limits = null;
      if (options.previewPlan) limits = getPlanDefinition(options.previewPlan).limits;
      else {
        const subscriptions = user ? store.listSubscriptionsForUser(user.id) : [];
        limits = getActivePlanDefinition(subscriptions).limits;
      }
      if (options.planLimits) return { ...limits, ...options.planLimits };
      return limits;
    },

    getAiQuota(user, options = {}) {
      const plan = this.getUserPlan(user, options);
      const limit = Number(plan.limits?.aiCommandsPerMonth ?? 0);
      const used = store.countAiUsageForUser(user, normalizeUsageMonth(options.month));
      const unlimited = limit >= 999999;
      return {
        plan: plan.plan,
        label: plan.label,
        used,
        limit,
        remaining: unlimited ? null : Math.max(0, limit - used),
        unlimited,
        exceeded: !unlimited && used >= limit,
      };
    },

    enforceAiQuota(user, options = {}, billable = true) {
      const quota = this.getAiQuota(user, options);
      if (billable && !quota.unlimited && quota.used >= quota.limit) {
        throw new Error("AI command monthly limit reached for the active plan.");
      }
      return quota;
    },

    createCompany(input) {
      const ownerUserId = input.ownerUserId || input.workspaceOwnerUserId || input.userId || null;
      const business = input.businessId ? store.getBusinessById(input.businessId) : null;
      return store.createCompany({
        ...input,
        ownerUserId: business?.ownerUserId || ownerUserId,
        businessId: business?.id || input.businessId || null,
      });
    },

    async createCompanyForUser(user, input = {}) {
      if (!user?.id) throw new Error("Authentication required");
      if (companyProvisioner) {
        return companyProvisioner.provisionCompany({
          ...input,
          ownerUserId: user.id,
          actorUserId: user.id,
          verifiedActorUserId: user.id,
        });
      }
      if (identityRepository) {
        const error = new Error("PostgreSQL company provisioning is not configured.");
        error.code = "PROVISIONING_UNAVAILABLE";
        throw error;
      }
      return this.createCompany({ ...input, ownerUserId: user.id });
    },

    async listAuthorizedCompanies(user, options = {}) {
      if (identityRepository) {
        if (!user?.id) throw new Error("Authentication required");
        const memberships = await identityRepository.listAuthorizedBusinesses(user.id);
        const requestedBusinessId = options.businessId || null;
        const visible = requestedBusinessId
          ? memberships.filter((entry) => entry.id === requestedBusinessId || entry.business_id === requestedBusinessId)
          : memberships;
        if (requestedBusinessId && visible.length === 0) {
          const error = new Error("Company access denied.");
          error.code = "TENANT_ACCESS_DENIED";
          throw error;
        }
        return visible.map((entry) => ({
          ...(entry.record && typeof entry.record === "object" ? entry.record : {}),
          id: entry.id,
          businessId: entry.business_id || entry.businessId || entry.id,
          name: entry.name,
          legalName: entry.legal_name || entry.legalName || entry.name,
          status: entry.status,
          role: entry.role,
          membershipStatus: entry.membership_status || entry.membershipStatus,
        }));
      }
      return this.listCompanies(user, options);
    },

    listCompanies(user, options = {}) {
      if (!options.businessId && !options.workspaceOwnerUserId && (!user || user.role === "admin")) return store.listCompanies();
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listCompanies().filter((company) => (
        (workspace.businessId && company.businessId === workspace.businessId)
        || company.ownerUserId === workspace.ownerUserId
      ));
    },

    updateCompanyKyc(companyId, updates) {
      return store.updateCompanyKyc(companyId, updates);
    },
    createDocumentRecord(input) {
      return store.createDocument(input);
    },

    listDocumentRecords() {
      return store.listDocuments();
    },

    listDocumentsForBusiness(businessId) {
      return store.listDocumentsForBusiness(businessId);
    },

    getDocumentRecordById(documentId) {
      return store.getDocumentById(documentId);
    },

    updateDocumentRecord(documentId, updates) {
      return store.updateDocument(documentId, updates);
    },

    findDocumentByIdempotencyKey(input = {}) {
      return store.findDocumentByIdempotencyKey(input);
    },

    listDocumentStorageKeys(businessId = "") {
      return store.listDocumentStorageKeys(businessId);
    },

    updateCompany(companyId, updates, options = {}) {
      let workspace = null;
      const company = store.listCompanies().find((entry) => entry.id === companyId);
      if (options.user) {
        workspace = this.resolveRecordsWorkspaceAccess(options.user, {
          ...options,
          workspaceOwnerUserId: options.workspaceOwnerUserId || updates.workspaceOwnerUserId || null,
        }, "manageSettings");
        if (!company || !((workspace.businessId && company.businessId === workspace.businessId) || company.ownerUserId === workspace.ownerUserId)) return null;
      }
      if (!company) return null;

      const merged = {
        ...company,
        ...updates,
      };
      const reevaluation = shouldReevaluateVerifiedKyc(company, merged);
      const reevaluationUpdates = reevaluation.shouldReevaluate
        ? {
          kycStatus: "pending",
          reviewStatus: "pending",
          reviewedAt: "",
          reviewNotes: "KYC re-evaluation required after material identity details changed.",
        }
        : {};

      const updated = store.updateCompany(companyId, {
        ...updates,
        ...reevaluationUpdates,
      });

      return settleMutation(updated, (resolved) => {
        if (!resolved || !reevaluation.shouldReevaluate || !options.user) return resolved;
        const audit = store.recordBusinessAuditEvent(options.user, {
          ownerUserId: workspace?.ownerUserId || resolved.ownerUserId || null,
          businessId: workspace?.businessId || resolved.businessId || null,
          companyId: resolved.id,
          category: "kyc",
          action: "kyc.material_identity_change_reverification_required",
          outcome: "info",
          targetType: "company",
          targetId: resolved.id,
          targetLabel: resolved.name || resolved.companyCode || resolved.id,
          message: "KYC moved back to pending because material identity details changed.",
          metadata: {
            fromKycStatus: company.kycStatus || "",
            toKycStatus: resolved.kycStatus || "",
            fromReviewStatus: company.reviewStatus || "",
            toReviewStatus: resolved.reviewStatus || "",
            changedMaterialFields: reevaluation.changedFields,
            requirementContextChanged: reevaluation.requirementContextChanged,
            previousRequirementContext: reevaluation.previousContext,
            nextRequirementContext: reevaluation.nextContext,
          },
        });
        return settleMutation(audit, () => resolved);
      });
    },

    createCustomer(input, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || { id: input.ownerUserId }, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || input.ownerUserId,
      }, "writeRecords");
      return store.createCustomer({
        ...input,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      });
    },

    listCustomers(user, options = {}) {
      if (!options.businessId && !options.workspaceOwnerUserId && (!user || user.role === "admin")) return store.listCustomers();
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const companyIds = new Set(store.listCompanies().filter((company) => (
        (workspace.businessId && company.businessId === workspace.businessId)
        || company.ownerUserId === workspace.ownerUserId
      )).map((company) => company.id));
      return store.listCustomers().filter((customer) => (
        (workspace.businessId && customer.businessId === workspace.businessId)
        || customer.ownerUserId === workspace.ownerUserId
        || companyIds.has(customer.companyId)
      ));
    },

    getCustomer(id, user, options = {}) {
      const current = store.getCustomer(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.ownerUserId,
      }, "read");
      const companyIds = new Set(store.listCompanies().filter((company) => (
        (workspace.businessId && company.businessId === workspace.businessId)
        || company.ownerUserId === workspace.ownerUserId
      )).map((company) => company.id));
      if (!((workspace.businessId && current.businessId === workspace.businessId) || current.ownerUserId === workspace.ownerUserId || companyIds.has(current.companyId))) return null;
      return current;
    },

    updateCustomer(id, updates = {}, options = {}) {
      const current = store.getCustomer(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (current.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: updates.workspaceOwnerUserId || options.workspaceOwnerUserId || current.ownerUserId,
      }, "writeRecords");
      const visible = this.getCustomer(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.updateCustomer(id, {
        ...updates,
        ownerUserId: workspace.ownerUserId,
      });
    },

    deleteCustomer(id, user, options = {}) {
      const current = store.getCustomer(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.ownerUserId,
      }, "writeRecords");
      const visible = this.getCustomer(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.deleteCustomer(id);
    },

    reactivateCustomer(id, user, options = {}) {
      const current = store.getCustomer(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.ownerUserId,
      }, "writeRecords");
      const visible = this.getCustomer(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.reactivateCustomer(id);
    },

    createVendor(input, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || { id: input.ownerUserId }, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || input.ownerUserId,
      }, "writeRecords");
      return store.createVendor({
        ...input,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      });
    },

    listVendors(user, options = {}) {
      if (!options.businessId && !options.workspaceOwnerUserId && (!user || user.role === "admin")) return store.listVendors();
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const companyIds = new Set(store.listCompanies().filter((company) => (
        (workspace.businessId && company.businessId === workspace.businessId)
        || company.ownerUserId === workspace.ownerUserId
      )).map((company) => company.id));
      return store.listVendors().filter((vendor) => (
        (workspace.businessId && vendor.businessId === workspace.businessId)
        || vendor.ownerUserId === workspace.ownerUserId
        || companyIds.has(vendor.companyId)
      ));
    },

    getVendor(id, user, options = {}) {
      const current = store.getVendor(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.ownerUserId,
      }, "read");
      const companyIds = new Set(store.listCompanies().filter((company) => (
        (workspace.businessId && company.businessId === workspace.businessId)
        || company.ownerUserId === workspace.ownerUserId
      )).map((company) => company.id));
      if (!((workspace.businessId && current.businessId === workspace.businessId) || current.ownerUserId === workspace.ownerUserId || companyIds.has(current.companyId))) return null;
      return current;
    },

    updateVendor(id, updates = {}, options = {}) {
      const current = store.getVendor(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (current.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: updates.workspaceOwnerUserId || options.workspaceOwnerUserId || current.ownerUserId,
      }, "writeRecords");
      const visible = this.getVendor(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.updateVendor(id, {
        ...updates,
        ownerUserId: workspace.ownerUserId,
      });
    },

    deleteVendor(id, user, options = {}) {
      const current = store.getVendor(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.ownerUserId,
      }, "writeRecords");
      const visible = this.getVendor(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.deleteVendor(id);
    },

    reactivateVendor(id, user, options = {}) {
      const current = store.getVendor(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.ownerUserId,
      }, "writeRecords");
      const visible = this.getVendor(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.reactivateVendor(id);
    },

    createInvoice(input, options = {}) {
      if (invoiceRepository && options.businessId && options.user?.id) return invoiceRepository.create({ ...input, businessId: options.businessId, actorUserId: options.user.id });
      requireFinancialDataPlane("Invoice creation");
      const actor = options.user || (input.actorUserId ? store.getUserById(input.actorUserId) : null) || (input.ownerUserId ? store.getUserById(input.ownerUserId) : null);
      const workspace = this.resolveRecordsWorkspaceAccess(actor, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || input.ownerUserId,
      }, "writeRecords");
      return store.createInvoice({
        ...input,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      }, this.getUserPlanLimits(workspace.owner, options));
    },

    runRecurringInvoiceScheduler(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "writeRecords");
      if (!this.userCanUseFeature(workspace.owner, "recurringInvoices", options)) {
        throw new Error("Recurring invoice auto-drafts are available on Standard and higher plans.");
      }
      return store.runRecurringInvoiceScheduler({
        ownerUserId: workspace.ownerUserId,
        targetDate: options.targetDate,
        maxPerTemplate: options.maxPerTemplate,
      });
    },

    runRecurringInvoiceSchedulerForAllUsers(options = {}) {
      const users = store.listUsers();
      const results = [];
      let pending = null;
      const addResult = (user, result) => results.push({ userId: user.id, email: user.email, ...result });
      const summarize = () => ({
        targetDate: options.targetDate || new Date().toISOString().slice(0, 10),
        usersChecked: users.length,
        usersProcessed: results.length,
        createdCount: results.reduce((sum, result) => sum + (result.created?.length || 0), 0),
        results,
      });
      users.forEach((user) => {
        if (!this.userCanUseFeature(user, "recurringInvoices", options)) return;
        const run = () => store.runRecurringInvoiceScheduler({ ownerUserId: user.id, targetDate: options.targetDate, maxPerTemplate: options.maxPerTemplate });
        if (pending) {
          pending = pending.then(run).then((result) => addResult(user, result));
          return;
        }
        const result = run();
        if (result && typeof result.then === "function") pending = result.then((resolved) => addResult(user, resolved));
        else addResult(user, result);
      });
      return pending ? pending.then(summarize) : summarize();
    },

    createPurchaseOrder(input, options = {}) {
      const actor = options.user || (input.actorUserId ? store.getUserById(input.actorUserId) : null) || (input.ownerUserId ? store.getUserById(input.ownerUserId) : null);
      const workspace = this.resolveRecordsWorkspaceAccess(actor, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || input.ownerUserId,
      }, "writeRecords");
      return store.createPurchaseOrder({
        ...input,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      }, this.getUserPlanLimits(workspace.owner, options));
    },

    createVendorBill(input, options = {}) {
      const actor = options.user || (input.actorUserId ? store.getUserById(input.actorUserId) : null) || (input.ownerUserId ? store.getUserById(input.ownerUserId) : null);
      const workspace = this.resolveRecordsWorkspaceAccess(actor, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || input.ownerUserId,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      return store.createVendorBill({
        ...input,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      }, this.getUserPlanLimits(workspace.owner, options));
    },

    createSalesCreditNote(input, options = {}) {
      const sourceInvoice = store.getInvoice(input.sourceInvoiceId || input.invoiceId);
      const actor = options.user || (input.actorUserId ? store.getUserById(input.actorUserId) : null) || (sourceInvoice?.ownerUserId ? store.getUserById(sourceInvoice.ownerUserId) : null) || (input.ownerUserId ? store.getUserById(input.ownerUserId) : null);
      const workspace = this.resolveRecordsWorkspaceAccess(actor, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || sourceInvoice?.ownerUserId || input.ownerUserId,
        businessId: input.businessId || options.businessId || sourceInvoice?.businessId || null,
      }, "writeRecords");
      return store.createSalesCreditNote({
        ...input,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      }, this.getUserPlanLimits(workspace.owner, options));
    },

    createVendorCredit(input, options = {}) {
      const sourceBill = store.getVendorBill(input.sourceVendorBillId || input.vendorBillId);
      const actor = options.user || (input.actorUserId ? store.getUserById(input.actorUserId) : null) || (sourceBill?.ownerUserId ? store.getUserById(sourceBill.ownerUserId) : null) || (input.ownerUserId ? store.getUserById(input.ownerUserId) : null);
      const workspace = this.resolveRecordsWorkspaceAccess(actor, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || sourceBill?.ownerUserId || input.ownerUserId,
        businessId: input.businessId || options.businessId || sourceBill?.businessId || null,
      }, "writeRecords");
      return store.createVendorCredit({
        ...input,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      }, this.getUserPlanLimits(workspace.owner, options));
    },

    listTeamMembers(user, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      return store.listTeamMembersForWorkspace(access.ownerUserId);
    },

    createTeamMember(user, input = {}, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
      }, "manageTeam");
      const email = String(input.email || "").trim().toLowerCase();
      const requestedRole = String(input.role || "viewer").trim().toLowerCase();
      const ownerEmail = String(access.owner?.email || "").trim().toLowerCase();
      const actorEmail = String(user.email || "").trim().toLowerCase();
      if (!email) throw new Error("Enter a valid team member email address.");
      if (!["accountant", "viewer"].includes(requestedRole)) {
        throw new Error("Sub-users can only be created as Accountant or Viewer.");
      }
      if (email === ownerEmail || email === actorEmail) {
        throw new Error("You cannot add the workspace owner/admin email as a sub-user. Please use a different email address for Accountant or Viewer access.");
      }
      const planDefinition = getPlanDefinition(this.getFreePlanSummary(access.owner).plan);
      const occupiedSeats = store.listTeamMembersForWorkspace(access.ownerUserId)
        .filter((member) => member.businessId === access.businessId
          && ["active", "invited"].includes(String(member.status || "").toLowerCase())
          && !(member.status === "invited" && member.inviteExpiresAt && new Date(member.inviteExpiresAt).getTime() <= Date.now()))
        .length;
      if (occupiedSeats >= Number(planDefinition.additionalTeamMembers || 0)) throw new Error(`${planDefinition.label} plan has no available team-member seats for this company.`);
      const matchingUsers = store.getUsersByEmail(email);
      if (matchingUsers.length > 1) {
        throw new Error("This email matches multiple user identities. Resolve the identity conflict before adding workspace access.");
      }
      if (matchingUsers.some((entry) => entry.role === "admin" || entry.isAdmin === true)) {
        throw new Error("Admin email addresses cannot be added as Accountant or Viewer sub-users.");
      }
      const existingMember = store.listTeamMembersForWorkspace(access.ownerUserId).find((member) => (
        String(member.email || "").trim().toLowerCase() === email
        && member.status !== "removed"
      ));
      if (existingMember) {
        throw new Error("This email already has workspace access. Remove or update the existing sub-user instead.");
      }
      return store.createTeamMember({
        ...input,
        email,
        role: requestedRole,
        ownerUserId: access.ownerUserId,
        businessId: access.businessId,
        invitedByUserId: user.id,
      });
    },

    updateTeamMember(user, memberId, updates = {}, options = {}) {
      const current = store.listTeamMembersForUser(user).find((member) => member.id === memberId);
      const ownerUserId = updates.workspaceOwnerUserId || current?.ownerUserId || user?.id;
      this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: ownerUserId,
      }, "manageTeam");
      if (updates.status === "active" && current?.status !== "active") {
        const access = this.requireBusinessWorkspaceAccess(user, { ...options, workspaceOwnerUserId: ownerUserId }, "manageTeam");
        const planDefinition = getPlanDefinition(this.getFreePlanSummary(access.owner).plan);
        const occupiedSeats = store.listTeamMembersForWorkspace(ownerUserId)
          .filter((member) => member.businessId === access.businessId && member.id !== memberId
            && ["active", "invited"].includes(String(member.status || "").toLowerCase())
            && !(member.status === "invited" && member.inviteExpiresAt && new Date(member.inviteExpiresAt).getTime() <= Date.now()))
          .length;
        if (occupiedSeats >= Number(planDefinition.additionalTeamMembers || 0)) throw new Error(`${planDefinition.label} plan has no available team-member seats for reactivation.`);
      }
      if (updates.role !== undefined && !["accountant", "viewer"].includes(String(updates.role || "").trim().toLowerCase())) {
        throw new Error("Sub-users can only be assigned Accountant or Viewer access.");
      }
      const member = store.updateTeamMember(memberId, {
        ...updates,
        role: updates.role !== undefined ? String(updates.role || "").trim().toLowerCase() : updates.role,
      }, user);
      return settleMutation(member, (resolved) => {
        if (!resolved) throw new Error("Team member not found");
        return resolved;
      });
    },

    async listBusinessWorkspaces(user) {
      if (!user?.id) throw new Error("Authentication required");
      if (identityRepository) {
        const memberships = await identityRepository.listAuthorizedBusinesses(user.id);
        return memberships.map((entry) => ({
          ...(entry.record && typeof entry.record === "object" ? entry.record : {}),
          id: entry.id,
          businessId: entry.business_id || entry.businessId || entry.id,
          name: entry.name,
          legalName: entry.legal_name || entry.legalName || entry.name,
          status: entry.status,
          role: entry.role,
          membershipStatus: entry.membership_status || entry.membershipStatus,
        }));
      }
      return store.listBusinessWorkspacesForUser(user);
    },

    createBusiness(user, input = {}) {
      return store.createBusinessForUser(user, input);
    },

    transferBusinessOwnership(user, businessId, newOwnerUserId, input = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, { businessId }, "manageSettings");
      if (access.role !== "owner" && access.role !== "admin") throw new Error("Only a business owner can transfer ownership");
      return store.transferBusinessOwnership(businessId, newOwnerUserId, input);
    },

    async getBusinessSettings(user, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      if (businessSettingsRepository) {
        const row = await businessSettingsRepository.getByBusinessId(access.businessId, access.ownerUserId);
        if (!row) return {
          id: "",
          ownerUserId: access.ownerUserId,
          companyId: options.companyId || access.companyId || null,
          businessId: access.businessId,
          emailSettings: {},
          paymentSettings: {},
          complianceProfile: {},
          workspaceAccess: access,
        };
        const record = row.record && typeof row.record === "object" ? row.record : {};
        return {
          ...record,
          id: row.id,
          ownerUserId: row.owner_user_id || access.ownerUserId,
          companyId: row.company_id || access.companyId || access.businessId,
          businessId: access.businessId,
          emailSettings: record.emailSettings || {},
          paymentSettings: record.paymentSettings || {},
          complianceProfile: record.complianceProfile || {},
          workspaceAccess: access,
        };
      }
      return store.getBusinessSettingsForUser(access.owner, options.companyId || access.companyId || null, access.businessId || null) || {
        id: "",
        ownerUserId: access.ownerUserId,
        companyId: options.companyId || access.companyId || null,
        emailSettings: {},
        paymentSettings: {},
        complianceProfile: {},
        workspaceAccess: access,
      };
    },

    resolveBusinessRazorpayCredentials(user, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, options.permission || "read");
      return store.resolveBusinessRazorpayCredentials(
        access.businessId,
        options.companyId || access.companyId || null,
        options.credentialVersionId || null,
      );
    },

    getBusinessRazorpayCredentialsForSystem(businessId, companyId = null, credentialVersionId = null) {
      return store.resolveBusinessRazorpayCredentials(businessId, companyId, credentialVersionId);
    },

    ensureProviderCredentialVersion(input = {}) {
      return store.ensureProviderCredentialVersion(input);
    },

    getProviderCredentialVersion(id, options = {}) {
      return store.getProviderCredentialVersion(id, options);
    },

    revokeProviderCredentialVersion(id, reason = "compromised") {
      return store.revokeProviderCredentialVersion(id, reason);
    },

    createProviderSettlement(user, input = {}, options = {}) {
      requireFinancialDataPlane("Provider settlements");
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        businessId: input.businessId || options.businessId || null,
      }, "manageSettings");
      return store.createProviderSettlement({
        ...input,
        businessId: access.businessId,
        companyId: input.companyId || options.companyId || access.companyId || null,
      });
    },

    getProviderSettlement(user, id, options = {}) {
      requireFinancialDataPlane("Provider settlement reads");
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      return store.getProviderSettlement(id, { businessId: access.businessId });
    },

    listProviderSettlements(user, options = {}) {
      requireFinancialDataPlane("Provider settlement reads");
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      return store.listProviderSettlements({ businessId: access.businessId, provider: options.provider });
    },

    evaluateProviderSettlementReadiness(user, id, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      const settlement = store.getProviderSettlement(id, { businessId: access.businessId });
      if (!settlement) return null;
      return store.evaluateProviderSettlementReadiness(settlement);
    },

    postProviderSettlementAccounting(user, id, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "manageSettings");
      const settlement = store.getProviderSettlement(id, { businessId: access.businessId });
      if (!settlement) return null;
      return store.postProviderSettlementAccounting(id);
    },

    getProviderSettlementForSystem(id, businessId) {
      return store.getProviderSettlement(id, { businessId });
    },

    createProviderSettlementForSystem(input = {}) {
      return store.createProviderSettlement(input);
    },

    submitProviderTaxDocument(user, input = {}, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, { ...options, businessId: input.businessId || options.businessId || null }, "manageSettings");
      return store.createProviderTaxDocument({ ...input, businessId: access.businessId });
    },

    getProviderTaxDocument(user, id, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      return store.getProviderTaxDocument(id, { businessId: access.businessId });
    },

    listProviderTaxDocuments(user, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      return store.listProviderTaxDocuments({ businessId: access.businessId, provider: options.provider });
    },

    createProviderTaxDocumentForSystem(input = {}) {
      return store.createProviderTaxDocumentForSystem(input);
    },

    resolvePaymentRequestProviderEvidence(input = {}) {
      return store.resolvePaymentRequestProviderEvidence(input);
    },

    getBusinessEmailDeliverySettings(user, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      return store.getRawBusinessSettingsForUser(access.owner, options.companyId || access.companyId || null, access.businessId || null)?.emailSettings || {};
    },

    async updateBusinessSettings(user, input = {}, options = {}) {
      if (businessSettingsRepository && identityRepository) {
        if (!user?.id) throw new Error("Authentication required");
        const businessId = input.businessId || options.businessId || input.companyId || options.companyId || "";
        const access = await identityRepository.resolveAuthorizedBusiness(user.id, businessId);
        if (!access || !["owner", "admin"].includes(String(access.role || "").toLowerCase())) {
          const error = new Error("Company access denied.");
          error.code = "TENANT_ACCESS_DENIED";
          throw error;
        }
        const patch = { ...input };
        delete patch.businessId;
        delete patch.companyId;
        delete patch.workspaceOwnerUserId;
        const updated = await businessSettingsRepository.updateByBusinessId(businessId, user.id, patch);
        return { ...(updated?.record || {}), id: updated?.id, ownerUserId: user.id, businessId };
      }
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "manageSettings");
      return store.upsertBusinessSettings(access.owner, input);
    },

    validateBusinessEmailSettings(user, input = {}, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
      }, "manageSettings");
      return store.validateBusinessEmailSettings(access.owner, input);
    },

    recordBusinessEmailDelivery(user, input = {}, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
      }, options.permission || "manageSettings");
      return store.recordBusinessEmailDelivery(access.owner, input);
    },

    recordBusinessAuditEvent(user, input = {}, options = {}) {
      const targetOwnerUserId = input.ownerUserId || input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id;
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: targetOwnerUserId,
        businessId: input.businessId || options.businessId || null,
      }, "read");
      return store.recordBusinessAuditEvent(user, {
        ...input,
        ownerUserId: access.ownerUserId,
        businessId: access.businessId,
        companyId: input.companyId || options.companyId || access.companyId || null,
        workspaceRole: input.workspaceRole || access.role || "",
      });
    },

    listBusinessAuditEvents(user, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      return store.listBusinessAuditEventsForWorkspace(access.ownerUserId, {
        ...options,
        companyId: options.companyId || "",
      });
    },

    listBusinessNotifications(user, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      const companyId = options.companyId || access.companyId || null;
      const settings = store.getBusinessSettingsForUser(access.owner, companyId) || {
        emailSettings: {},
        paymentSettings: {},
        complianceProfile: {},
      };
      const compliance = store.getBusinessComplianceDashboard(access.owner, companyId);
      const approvals = store.listApprovalRequestsForUser(access.owner);
      const teamMembers = store.listTeamMembersForWorkspace(access.ownerUserId);
      const apiKeys = store.listApiKeysForUser(access.owner);
      const auditEvents = store.listBusinessAuditEventsForWorkspace(access.ownerUserId, {
        companyId: companyId || "",
        limit: 100,
      });
      const emailSettings = settings.emailSettings || {};
      const paymentSettings = settings.paymentSettings || {};
      const reminderCounts = compliance?.complianceEngine?.reminders?.counts || {};
      const complianceSummary = compliance?.complianceEngine?.summary || {};
      const notifications = [];
      const addNotification = (notification) => {
        notifications.push({
          id: notification.id,
          severity: notification.severity || "green",
          category: notification.category || "workspace",
          title: notification.title || "Workspace notice",
          message: notification.message || "",
          actionLabel: notification.actionLabel || "Open",
          targetSection: notification.targetSection || "workspace-audit-trail",
          sourceType: notification.sourceType || "computed",
          sourceId: notification.sourceId || "",
          retryType: notification.retryType || "",
          retryTargetId: notification.retryTargetId || "",
          retryLabel: notification.retryLabel || "",
          createdAt: notification.createdAt || new Date().toISOString(),
        });
      };

      const smtpConfigured = Boolean(emailSettings.smtpHost && emailSettings.smtpPort && emailSettings.smtpUser && emailSettings.fromEmail && emailSettings.smtpPassConfigured);
      const smtpStatus = String(emailSettings.lastDeliveryStatus || emailSettings.lastTestStatus || "").toLowerCase();
      if (!smtpConfigured) {
        addNotification({
          id: "smtp.not_configured",
          severity: "amber",
          category: "smtp",
          title: "Business SMTP is not fully configured",
          message: "Invite emails, approval notices, and compliance reminders need validated business SMTP settings.",
          actionLabel: "Open Email Settings",
          targetSection: "workspace-email-settings",
          sourceType: "business_settings",
          sourceId: settings.id || "",
        });
      } else if (["failed", "error"].includes(smtpStatus) || smtpStatus.includes("missing:")) {
        addNotification({
          id: "smtp.delivery_failed",
          severity: "red",
          category: "smtp",
          title: "Business SMTP needs attention",
          message: emailSettings.lastDeliveryMessage || emailSettings.lastTestStatus || "The latest SMTP validation or delivery attempt failed.",
          actionLabel: "Check SMTP",
          targetSection: "workspace-email-settings",
          sourceType: "business_settings",
          sourceId: settings.id || "",
          retryType: emailSettings.lastDeliveryAction === "gateway_attention" ? "gateway" : "",
          retryTargetId: settings.id || "",
          retryLabel: emailSettings.lastDeliveryAction === "gateway_attention" ? "Retry Email" : "",
        });
      }

      const gatewayReady = Boolean(paymentSettings.keyId && paymentSettings.keySecretConfigured && paymentSettings.webhookSecretConfigured && paymentSettings.paymentLinkEnabled);
      if (!gatewayReady) {
        addNotification({
          id: "gateway.not_ready",
          severity: "amber",
          category: "gateway",
          title: "Business payment links are not ready",
          message: "Add Razorpay key, secret, webhook secret, and enable payment links before invoice collection can run from the business account.",
          actionLabel: "Open Gateway",
          targetSection: "workspace-gateway-settings",
          sourceType: "business_settings",
          sourceId: settings.id || "",
          retryType: "gateway",
          retryTargetId: settings.id || "",
          retryLabel: "Email Notice",
        });
      }

      const complianceTasks = compliance?.complianceTasks || [];
      const firstActionableComplianceTask = complianceTasks.find((task) => ["overdue", "due_this_month", "upcoming"].includes(String(task.reminderStatus || "").toLowerCase()))
        || complianceTasks.find((task) => String(task.status || "").toLowerCase() !== "completed");
      if (Number(reminderCounts.overdue || 0) > 0) {
        addNotification({
          id: "compliance.overdue",
          severity: "red",
          category: "compliance",
          title: `${reminderCounts.overdue} compliance item${reminderCounts.overdue === 1 ? "" : "s"} overdue`,
          message: "Review overdue statutory, GST, audit, or filing tasks from the compliance profile.",
          actionLabel: "Open Compliance",
          targetSection: "workspace-compliance-profile",
          sourceType: "compliance_dashboard",
          retryType: firstActionableComplianceTask?.id ? "compliance" : "",
          retryTargetId: firstActionableComplianceTask?.id || "",
          retryLabel: firstActionableComplianceTask?.id ? "Send Reminder" : "",
        });
      } else if (Number(reminderCounts.actionable || reminderCounts.dueThisMonth || 0) > 0) {
        addNotification({
          id: "compliance.actionable",
          severity: "amber",
          category: "compliance",
          title: `${reminderCounts.actionable || reminderCounts.dueThisMonth} compliance item${(reminderCounts.actionable || reminderCounts.dueThisMonth) === 1 ? "" : "s"} need follow-up`,
          message: "Use the compliance profile to update status, responsible person, and reminder schedule.",
          actionLabel: "Open Compliance",
          targetSection: "workspace-compliance-profile",
          sourceType: "compliance_dashboard",
          retryType: firstActionableComplianceTask?.id ? "compliance" : "",
          retryTargetId: firstActionableComplianceTask?.id || "",
          retryLabel: firstActionableComplianceTask?.id ? "Send Reminder" : "",
        });
      } else if (Number(complianceSummary.pending || 0) > 0) {
        addNotification({
          id: "compliance.tracked",
          severity: "green",
          category: "compliance",
          title: `${complianceSummary.pending} compliance item${complianceSummary.pending === 1 ? "" : "s"} being tracked`,
          message: "No compliance reminders are currently overdue or due this month.",
          actionLabel: "Open Compliance",
          targetSection: "workspace-compliance-profile",
          sourceType: "compliance_dashboard",
        });
      }

      const pendingApprovals = approvals.filter((approval) => String(approval.status || "pending").toLowerCase() === "pending");
      if (pendingApprovals.length) {
        addNotification({
          id: "approvals.pending",
          severity: "amber",
          category: "approval",
          title: `${pendingApprovals.length} approval request${pendingApprovals.length === 1 ? "" : "s"} pending`,
          message: "Open the approval queue to approve or reject pending invoice, PO, or WO requests.",
          actionLabel: "Open Approvals",
          targetSection: "workspace-approval-queue",
          sourceType: "approval_requests",
          retryType: pendingApprovals[0]?.id ? "approval" : "",
          retryTargetId: pendingApprovals[0]?.id || "",
          retryLabel: pendingApprovals[0]?.id ? "Retry Email" : "",
        });
      }

      const failedEvents = auditEvents.filter((event) => ["failed", "blocked", "not_configured"].includes(String(event.outcome || "").toLowerCase()));
      failedEvents.slice(0, 3).forEach((event) => {
        addNotification({
          id: `audit.${event.id}`,
          severity: String(event.outcome || "").toLowerCase() === "failed" ? "red" : "amber",
          category: event.category || "audit",
          title: event.message || "Workspace event needs review",
          message: `${event.category || "Workspace"} event: ${event.action || "activity"} (${event.outcome || "info"}).`,
          actionLabel: "Open Audit Trail",
          targetSection: "workspace-audit-trail",
          sourceType: "business_audit_event",
          sourceId: event.id,
          retryType: event.targetType === "team_member"
            ? "team_access"
            : event.targetType === "approval_request"
              ? "approval"
              : event.targetType === "compliance_task"
                ? "compliance"
                : event.category === "gateway"
                  ? "gateway"
                  : "",
          retryTargetId: ["team_member", "approval_request", "compliance_task"].includes(event.targetType) ? event.targetId : settings.id || "",
          retryLabel: ["team_member", "approval_request", "compliance_task"].includes(event.targetType) || event.category === "gateway" ? "Retry Email" : "",
          createdAt: event.createdAt,
        });
      });

      const activeApiKeys = apiKeys.filter((key) => String(key.status || "active").toLowerCase() === "active");
      if (activeApiKeys.length) {
        addNotification({
          id: "api_keys.active",
          severity: "green",
          category: "api_key",
          title: `${activeApiKeys.length} active API key${activeApiKeys.length === 1 ? "" : "s"}`,
          message: "Review API keys regularly and revoke keys that are no longer used.",
          actionLabel: "Open API Access",
          targetSection: "workspace-api-access",
          sourceType: "api_keys",
        });
      }

      if (teamMembers.length) {
        addNotification({
          id: "team.active",
          severity: "green",
          category: "team",
          title: `${teamMembers.length} sub-user${teamMembers.length === 1 ? "" : "s"} configured`,
          message: "Sub-user access is controlled by verified email login and workspace role permissions.",
          actionLabel: "Open Sub-users",
          targetSection: "workspace-team-access",
          sourceType: "team_members",
        });
      }

      if (!notifications.some((notification) => ["red", "amber"].includes(notification.severity))) {
        addNotification({
          id: "workspace.healthy",
          severity: "green",
          category: "workspace",
          title: "Business workspace has no urgent operational alerts",
          message: `Compliance pending: ${complianceSummary.pending || 0}. SMTP, gateway, approvals, team, and API status are available below.`,
          actionLabel: "Open Audit Trail",
          targetSection: "workspace-audit-trail",
          sourceType: "computed",
        });
      }

      const severityOrder = { red: 0, amber: 1, green: 2 };
      return notifications
        .sort((a, b) => (severityOrder[a.severity] ?? 3) - (severityOrder[b.severity] ?? 3) || String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, 25);
    },

    getBusinessComplianceDashboard(user, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      return store.getBusinessComplianceDashboard(access.owner, options.companyId || access.companyId || null);
    },

    getAccountingSummary(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      return getAccountingSummary(workspace.owner, { ...workspace.options, actorUserId: user.id, identityRepository });
    },

    getLedgerAccounts(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      return getLedgerAccounts(workspace.owner, { ...workspace.options, actorUserId: user.id, identityRepository });
    },

    getProviderFeeAccountAuthority(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.getProviderFeeAccountAuthority(workspace.businessId);
    },

    createLedgerAccount(user, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, {
        ...options,
        businessId: input.businessId || input.companyId || options.businessId || options.companyId || null,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user.id,
      }, "writeRecords");
      return createLedgerAccount(workspace.owner, input, { ...workspace.options, actorUserId: user.id, identityRepository });
    },

    getJournalEntries(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      return getJournalEntries(workspace.owner, { ...workspace.options, actorUserId: user.id, identityRepository });
    },

    createJournalEntry(user, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, {
        ...options,
        businessId: input.businessId || input.companyId || options.businessId || options.companyId || null,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user.id,
      }, "writeRecords");
      return createJournalEntry(workspace.owner, input, { ...workspace.options, actorUserId: user.id, identityRepository });
    },

    async listAccountingEventLedger(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      if (companyDataPlane) {
        const events = accountingEventRepository
          ? await accountingEventRepository.listEvents({ ...options, businessId: workspace.businessId })
          : [];
        return { businessId: workspace.businessId, financialEvents: events, reconciliation: await reconcilePostgresAccounting({ ...options, businessId: workspace.businessId, actorUserId: user.id, companyDataPlane }) };
      }
      if (accountingEventRepository && deps.accountingEventLedgerReady === true) {
        return accountingEventRepository.listEvents({ ...options, businessId: workspace.businessId });
      }
      if (identityRepository) {
        if (companyDataPlane) {
          const error = new Error("PostgreSQL accounting event ledger is not yet migrated for company-data-plane mode.");
          error.code = "ACCOUNTING_EVENT_LEDGER_MIGRATION_REQUIRED";
          throw error;
        }
        const error = new Error("PostgreSQL accounting event ledger is not yet available.");
        error.code = "ACCOUNTING_EVENT_LEDGER_UNAVAILABLE";
        throw error;
      }
      return {
        businessId: workspace.businessId,
        accounts: store.listLedgerAccountsForBusiness(workspace.businessId || workspace.ownerUserId),
        financialEvents: store.listFinancialEventsForBusiness(workspace.businessId || workspace.ownerUserId),
        journals: store.listAccountingJournalsForBusiness(workspace.businessId || workspace.ownerUserId),
        reconciliation: store.reconcileAccountingForBusiness(workspace.businessId || workspace.ownerUserId),
      };
    },

    createManualAccountingJournal(user, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      if (companyDataPlane) {
        throw new Error("Manual journal operations must use the PostgreSQL company-data-plane journal endpoint.");
      }
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        businessId: input.businessId || options.businessId || null,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user.id,
      }, "writeRecords");
      return store.createManualAccountingJournal({
        ...input,
        businessId: workspace.businessId || input.businessId,
      });
    },

    getFinancialReport(user, reportType, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const businessId = workspace.businessId || options.businessId;
      if (!businessId) throw new Error("Business is required for financial reporting.");
      if (companyDataPlane) {
        const accountingOptions = {
          ...options,
          businessId,
          companyId: businessId,
          workspaceOwnerUserId: workspace.ownerUserId,
          companyDataPlane,
          actorUserId: user.id,
          identityRepository,
        };
        if (reportType === "trial-balance") return getAccountingSummary(workspace.owner, accountingOptions);
        if (reportType === "general-ledger") return getLedgerAccounts(workspace.owner, accountingOptions);
        throw new Error(`Financial report '${reportType}' is unavailable until its PostgreSQL source is migrated.`);
      }
      const state = store.exportState();
      const reportOptions = {
        from: options.from,
        to: options.to,
        asOf: options.asOf,
        accountId: options.accountId,
        accountCode: options.accountCode,
        includeSettled: options.includeSettled,
        bankAccountId: options.bankAccountId,
        financialYear: options.financialYear,
        closeDate: options.closeDate,
        includeClosingEntries: options.includeClosingEntries,
      };
      switch (reportType) {
        case "profit-loss":
          return buildProfitLoss(state, businessId, reportOptions);
        case "trial-balance":
          return buildTrialBalance(state, businessId, reportOptions);
        case "general-ledger":
          return buildGeneralLedger(state, businessId, reportOptions);
        case "receivables":
          return buildReceivablesReport(state, businessId, reportOptions);
        case "ageing":
          return buildAgeingReport(state, businessId, reportOptions);
        case "sales":
          return buildSalesReport(state, businessId, reportOptions);
        case "gst-summary":
          return buildGstSummary(state, businessId, reportOptions);
        case "payments":
          return buildPaymentSummary(state, businessId, reportOptions);
        case "purchase-register":
          return buildPurchaseRegister(state, businessId, reportOptions);
        case "expense-summary":
          return buildExpenseSummary(state, businessId, reportOptions);
        case "vendor-payables":
          return buildVendorPayablesReport(state, businessId, reportOptions);
        case "payables-ageing":
          return buildPayablesAgeingReport(state, businessId, reportOptions);
        case "vendor-payments":
          return buildVendorPaymentSummary(state, businessId, reportOptions);
        case "credit-notes":
          return buildCreditNoteRegister(state, businessId, reportOptions);
        case "vendor-credits":
          return buildVendorCreditRegister(state, businessId, reportOptions);
        case "customer-refunds":
          return buildCustomerRefundRegister(state, businessId, reportOptions);
        case "vendor-refunds":
          return buildVendorRefundRegister(state, businessId, reportOptions);
        case "bank-reconciliation":
          return store.getBankReconciliationSummary({ ...reportOptions, businessId, bankAccountId: options.bankAccountId });
        case "gst-sales-register":
          return store.getGstSalesRegister({ ...reportOptions, businessId });
        case "gst-purchase-register":
          return store.getGstPurchaseRegister({ ...reportOptions, businessId });
        case "gst-reconciliation":
          return store.getGstComplianceReconciliation({ ...reportOptions, businessId });
        case "tds-register":
          return store.getTdsRegister({ ...reportOptions, businessId });
        case "tds-reconciliation":
          return store.getTdsReconciliation({ ...reportOptions, businessId });
        case "compliance-readiness":
          return store.getComplianceReadiness({ ...reportOptions, businessId });
        case "compliance-obligations":
          return { businessId, rows: store.listComplianceObligationsForUser(workspace.owner, businessId) };
        case "balance-sheet":
          return store.getBalanceSheet({ ...reportOptions, businessId });
        case "year-end-readiness":
          return store.getYearEndCloseReadiness({ ...reportOptions, businessId });
        case "year-end-preview":
          return store.previewYearEndClose({ ...reportOptions, businessId });
        case "year-end-report-bundle":
          return store.getYearEndReportBundle({ ...reportOptions, businessId });
        case "opening-roll-forward":
          return store.getOpeningRollForwardSummary({ ...reportOptions, businessId });
        case "comparative-financial-years":
          return store.getComparativeFinancialYears({ ...reportOptions, businessId });
        case "reconciliation":
          return buildFinancialReconciliation(state, businessId, reportOptions);
        case "bundle":
          return buildFinancialReportBundle(state, businessId, reportOptions);
        default:
          throw new Error("Unknown financial report type.");
      }
    },

    getBookEntries(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      return getBookEntries(workspace.owner, { ...workspace.options, actorUserId: user.id, identityRepository });
    },

    getGstComplianceSummary(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      return getGstComplianceSummary(workspace.owner, { ...workspace.options, actorUserId: user.id, identityRepository });
    },

    getLedgerAccountEntries(user, accountId, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      return getLedgerAccountEntries(workspace.owner, accountId, { ...workspace.options, actorUserId: user.id, identityRepository });
    },

    listLedgerTransactions(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      if (!companyDataPlane) throw new Error("PostgreSQL company-data-plane ledger is required.");
      return listPostgresLedgerTransactions(options, { ...workspace.options, businessId: workspace.businessId, actorUserId: user.id, companyDataPlane });
    },

    reconcileAccounting(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      if (!companyDataPlane) throw new Error("PostgreSQL company-data-plane reconciliation is required.");
      return reconcilePostgresAccounting({ ...workspace.options, businessId: workspace.businessId, actorUserId: user.id, companyDataPlane });
    },

    reverseJournal(user, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const workspace = this.resolveAccountingWorkspace(user, { ...options, businessId: input.businessId || options.businessId }, "writeRecords");
      if (!companyDataPlane) throw new Error("PostgreSQL company-data-plane reversal is required.");
      return reversePostgresJournal(input, { ...workspace.options, businessId: workspace.businessId, actorUserId: user.id, companyDataPlane });
    },

    updateComplianceTask(user, taskId, input = {}, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
      }, "compliance");
      return store.updateComplianceTask(access.owner, taskId, input);
    },

    recordComplianceReminderDelivery(user, taskId, input = {}, options = {}) {
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
      }, "compliance");
      return store.recordComplianceReminderDelivery(access.owner, taskId, input);
    },
    listApprovalRequests(user, options = {}) {
      const targetOwnerUserId = options.workspaceOwnerUserId || user?.id;
      if (targetOwnerUserId === user?.id) {
        this.requireFeature(user, "approvals", options);
        return store.listApprovalRequestsForUser(user);
      }
      const access = this.requireBusinessWorkspaceAccess(user, options, "read");
      return store.listApprovalRequestsForUser(access.owner);
    },

    createApprovalRequest(user, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const targetOwnerUserId = input.workspaceOwnerUserId || options.workspaceOwnerUserId || user.id;
      if (targetOwnerUserId === user.id) {
        this.requireFeature(user, "approvals", options);
        return store.createApprovalRequest({
          ...input,
          ownerUserId: user.id,
          requestedByUserId: user.id,
        });
      }
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: targetOwnerUserId,
      }, "approvals");
      return store.createApprovalRequest({
        ...input,
        ownerUserId: access.ownerUserId,
        requestedByUserId: user.id,
      });
    },

    decideApprovalRequest(user, approvalId, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const targetOwnerUserId = input.workspaceOwnerUserId || options.workspaceOwnerUserId || user.id;
      if (targetOwnerUserId === user.id) {
        this.requireFeature(user, "approvals", options);
        const request = store.decideApprovalRequest(approvalId, {
          ...input,
          approverUserId: user.id,
        }, user);
        return settleMutation(request, (resolved) => {
          if (!resolved) throw new Error("Approval request not found");
          return resolved;
        });
      }
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: targetOwnerUserId,
      }, "approvals");
      const request = store.decideApprovalRequest(approvalId, {
        ...input,
        approverUserId: user.id,
      }, access.owner);
      return settleMutation(request, (resolved) => {
        if (!resolved) throw new Error("Approval request not found");
        return resolved;
      });
    },

    recordApprovalNotification(user, approvalId, input = {}, options = {}) {
      const targetOwnerUserId = input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id;
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: targetOwnerUserId,
      }, "read");
      const request = store.recordApprovalNotification(approvalId, input, access.owner);
      return settleMutation(request, (resolved) => {
        if (!resolved) throw new Error("Approval request not found");
        return resolved;
      });
    },

    listApiKeys(user, options = {}) {
      const targetOwnerUserId = options.workspaceOwnerUserId || user?.id;
      if (!options.businessId && targetOwnerUserId === user?.id) {
        this.requireFeature(user, "apiAccess", options);
        return store.listApiKeysForUser(user);
      }
      const access = this.requireBusinessWorkspaceAccess(user, options, "apiAccess");
      return store.listApiKeysForUser(access.owner);
    },

    createApiKey(user, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const targetOwnerUserId = input.workspaceOwnerUserId || options.workspaceOwnerUserId || user.id;
      if (!input.businessId && !options.businessId && targetOwnerUserId === user.id) {
        this.requireFeature(user, "apiAccess", options);
        const business = store.getBusinessById(input.businessId || user.id);
        return store.createApiKey({
          ...input,
          ownerUserId: user.id,
          businessId: business?.id || input.businessId || null,
        });
      }
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: targetOwnerUserId,
        businessId: input.businessId || options.businessId || null,
      }, "apiAccess");
      return store.createApiKey({
        ...input,
        ownerUserId: access.ownerUserId,
        businessId: access.businessId,
      });
    },

    revokeApiKey(user, apiKeyId, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const targetOwnerUserId = options.workspaceOwnerUserId || user.id;
      if (!options.businessId && targetOwnerUserId === user.id) {
        this.requireFeature(user, "apiAccess", options);
        return settleMutation(store.revokeApiKey(apiKeyId, user), (key) => {
          if (!key) throw new Error("API key not found");
          return key;
        });
      }
      const access = this.requireBusinessWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: targetOwnerUserId,
      }, "apiAccess");
      return settleMutation(store.revokeApiKey(apiKeyId, access.owner), (key) => {
        if (!key) throw new Error("API key not found");
        return key;
      });
    },

    validateWordPressConnection(input = {}) {
      const apiKey = String(input.apiKey || input.api_key || "").trim();
      const accountEmail = String(input.accountEmail || input.account_email || "").trim().toLowerCase();
      if (!apiKey) throw new Error("WordPress API key is required.");
      const key = store.findActiveApiKeyByToken(apiKey);
      if (!key) throw new Error("Invalid or revoked WordPress API key.");
      const business = store.getBusinessById(key.businessId || key.ownerUserId);
      const owner = store.getUserById(business?.ownerUserId || key.ownerUserId);
      if (!owner) throw new Error("API key owner was not found.");
      if (accountEmail && owner.email.toLowerCase() !== accountEmail) {
        throw new Error("API key does not belong to the supplied EazInvoice account email.");
      }
      const suppliedBusinessId = String(input.businessId || "").trim();
      const suppliedWorkspaceOwnerUserId = String(input.workspaceOwnerUserId || input.ownerUserId || "").trim();
      if (suppliedBusinessId && suppliedBusinessId !== business?.id) {
        throw new Error("API key does not belong to the supplied business.");
      }
      if (suppliedWorkspaceOwnerUserId && suppliedWorkspaceOwnerUserId !== business?.legacyOwnerUserId && suppliedWorkspaceOwnerUserId !== business?.ownerUserId) {
        throw new Error("API key does not belong to the supplied workspace owner.");
      }
      const plan = this.getFreePlanSummary(owner);
      return {
        ok: true,
        account: {
          name: owner.name,
          email: owner.email,
        },
        business: {
          id: business?.id || "",
          name: business?.name || owner.name || owner.email,
          legacyOwnerUserId: business?.legacyOwnerUserId || key.ownerUserId,
        },
        plan: {
          id: plan.plan,
          label: plan.label,
          limits: plan.limits,
          features: plan.features,
          highlights: plan.highlights,
          billingCycle: plan.subscription?.billingCycle || getPlanDefinition(plan.plan).billingCycle,
          subscriptionStatus: plan.subscription?.status || (plan.plan === "free" ? "free" : "active"),
        },
        wordpress: {
          unlocked: Boolean(plan.features.wordpressPaid),
          gatewayReady: Boolean(plan.features.razorpayCollections),
          aiReady: Boolean(plan.features.aiInvoiceAssist || plan.features.aiPoAssist),
        },
        apiKey: {
          id: key.id,
          businessId: business?.id || key.businessId || "",
          label: key.label,
          tokenPreview: key.tokenPreview,
          scopes: key.scopes || [],
          status: key.status,
          createdAt: key.createdAt,
        },
      };
    },

    getAiCommandContext(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return {
        user: workspace.owner,
        actorUser: user,
        workspaceAccess: workspace.access,
        companies: this.listCompanies(user, options),
        customers: this.listCustomers(user, options),
        invoices: this.listInvoices(user, options),
        purchaseOrders: this.listPurchaseOrders(user, options),
        payments: this.listPayments(user, options),
      };
    },

    createApprovedAiDraft(user, input = {}, options = {}) {
      const approved = input.approvedDraft || {};
      const intent = String(approved.intent || "").trim();
      const payload = approved.payload || {};
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "writeRecords");
      const featureUser = workspace.owner;
      const featureOptions = { ...options, workspaceOwnerUserId: workspace.ownerUserId };
      if (intent === "invoice") {
        if (!this.userCanUseFeature(featureUser, "aiInvoiceAssist", featureOptions)) {
          throw new Error("AI invoice assistant is available on Pro and Business plans.");
        }
        this.enforceAiQuota(featureUser, featureOptions, true);
        const plan = this.getUserPlan(featureUser, featureOptions).plan;
        const invoice = this.createInvoice({
          ...payload,
          ownerUserId: workspace.ownerUserId,
          status: "draft",
          paymentStatus: "draft",
        }, { ...featureOptions, user });
        const usage = store.createAiUsageLog({
          ownerUserId: workspace.ownerUserId,
          actorUserId: user.id,
          plan,
          provider: "approved",
          intent,
          status: "saved",
          command: input.command,
          billable: true,
        });
        return settleMutation(invoice, (resolvedInvoice) => settleMutation(usage, () => ({
          intent,
          confidence: approved.confidence || "approved",
          message: "Approved AI invoice draft saved. Review it before creating the final invoice.",
          createdRecord: resolvedInvoice,
          quota: this.getAiQuota(featureUser, featureOptions),
        })));
      }
      if (intent === "purchase_order") {
        if (!this.userCanUseFeature(featureUser, "aiPoAssist", featureOptions)) {
          throw new Error("AI PO and Work Order assistant is available on Pro and Business plans.");
        }
        this.enforceAiQuota(featureUser, featureOptions, true);
        const plan = this.getUserPlan(featureUser, featureOptions).plan;
        const purchaseOrder = this.createPurchaseOrder({
          ...payload,
          ownerUserId: workspace.ownerUserId,
          status: "draft",
        }, { ...featureOptions, user });
        const usage = store.createAiUsageLog({
          ownerUserId: workspace.ownerUserId,
          actorUserId: user.id,
          plan,
          provider: "approved",
          intent,
          status: "saved",
          command: input.command,
          billable: true,
        });
        return settleMutation(purchaseOrder, (resolvedPurchaseOrder) => settleMutation(usage, () => ({
          intent,
          confidence: approved.confidence || "approved",
          message: "Approved AI PO/WO draft saved. Review it before creating the final document.",
          createdRecord: resolvedPurchaseOrder,
          quota: this.getAiQuota(featureUser, featureOptions),
        })));
      }
      throw new Error("Approved AI draft is missing a valid invoice or PO payload.");
    },

    finalizeAiCommandResult(user, input = {}, options = {}, result, provider = "local") {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, result.intent === "report_summary" ? "read" : "writeRecords");
      const featureUser = workspace.owner;
      const featureOptions = { ...options, workspaceOwnerUserId: workspace.ownerUserId };
      const plan = this.getUserPlan(featureUser, featureOptions);
      const shouldBill = input.approvedPreview !== true && input.approvedDraft === undefined;
      const withQuota = (payload) => ({ ...payload, quota: this.getAiQuota(featureUser, featureOptions) });
      const recordUsage = (usageInput, onSuccess) => settleMutation(store.createAiUsageLog(usageInput), onSuccess);

      const shouldSaveDraft = input.saveDraft !== false && input.previewOnly !== true;
      if (result.intent === "clarification") {
        if (!this.userCanUseFeature(featureUser, "aiInvoiceAssist", featureOptions) && !this.userCanUseFeature(featureUser, "aiPoAssist", featureOptions)) {
          throw new Error("AI assistant is available on Pro and Business plans.");
        }
        this.enforceAiQuota(featureUser, featureOptions, shouldBill);
        return recordUsage({
          ownerUserId: workspace.ownerUserId,
          actorUserId: user.id,
          plan: plan.plan,
          provider,
          intent: result.intent,
          status: "clarification",
          command: input.command,
          billable: shouldBill,
        }, () => withQuota({ ...result, provider }));
      }
      if (result.intent === "invoice") {
        if (!this.userCanUseFeature(featureUser, "aiInvoiceAssist", featureOptions)) {
          throw new Error("AI invoice assistant is available on Pro and Business plans.");
        }
        this.enforceAiQuota(featureUser, featureOptions, shouldBill);
        const usageInput = {
          ownerUserId: workspace.ownerUserId,
          actorUserId: user.id,
          plan: plan.plan,
          provider,
          intent: result.intent,
          status: shouldSaveDraft ? "saved" : "preview",
          command: input.command,
          billable: shouldBill,
        };
        if (!shouldSaveDraft) {
          return recordUsage(usageInput, () => withQuota({
            ...result,
            provider,
            proposedRecord: {
              ...result.payload,
              ...(result.preview || {}),
            },
          }));
        }
        const invoice = this.createInvoice({
          ...result.payload,
          workspaceOwnerUserId: workspace.ownerUserId,
        }, { ...featureOptions, user });
        return recordUsage(usageInput, () => settleMutation(invoice, (resolvedInvoice) => withQuota({
          ...result,
          provider,
          createdRecord: resolvedInvoice,
        })));
      }
      if (result.intent === "purchase_order") {
        if (!this.userCanUseFeature(featureUser, "aiPoAssist", featureOptions)) {
          throw new Error("AI PO and Work Order assistant is available on Pro and Business plans.");
        }
        this.enforceAiQuota(featureUser, featureOptions, shouldBill);
        const usageInput = {
          ownerUserId: workspace.ownerUserId,
          actorUserId: user.id,
          plan: plan.plan,
          provider,
          intent: result.intent,
          status: shouldSaveDraft ? "saved" : "preview",
          command: input.command,
          billable: shouldBill,
        };
        if (!shouldSaveDraft) {
          return recordUsage(usageInput, () => withQuota({
            ...result,
            provider,
            proposedRecord: {
              ...result.payload,
              ...(result.preview || {}),
            },
          }));
        }
        const purchaseOrder = this.createPurchaseOrder({
          ...result.payload,
          workspaceOwnerUserId: workspace.ownerUserId,
        }, { ...featureOptions, user });
        return recordUsage(usageInput, () => settleMutation(purchaseOrder, (resolvedPurchaseOrder) => withQuota({
          ...result,
          provider,
          createdRecord: resolvedPurchaseOrder,
        })));
      }
      if (!this.userCanUseFeature(featureUser, "advancedReports", featureOptions)) {
        throw new Error("AI report assistant is available on Pro and Business plans.");
      }
      this.enforceAiQuota(featureUser, featureOptions, shouldBill);
      return recordUsage({
        ownerUserId: workspace.ownerUserId,
        actorUserId: user.id,
        plan: plan.plan,
        provider,
        intent: result.intent,
        status: "report",
        command: input.command,
        billable: shouldBill,
      }, () => withQuota({ ...result, provider }));
    },

    runAiCommand(user, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      if (input.approvedDraft) return this.createApprovedAiDraft(user, input, options);
      const command = String(input.command || "").trim();
      if (!command) throw new Error("Enter a command for the AI assistant.");
      const context = this.getAiCommandContext(user, options);
      const result = buildAiCommand(command, context);
      return this.finalizeAiCommandResult(user, input, options, result, "local");
    },

    async runAiCommandAsync(user, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      if (input.approvedDraft) return this.createApprovedAiDraft(user, input, options);
      const command = String(input.command || "").trim();
      if (!command) throw new Error("Enter a command for the AI assistant.");
      const featureUser = this.resolveWorkspaceFeatureUser(user, options, "read");
      if (!this.userCanUseFeature(featureUser, "aiInvoiceAssist", options)
        && !this.userCanUseFeature(featureUser, "aiPoAssist", options)
        && !this.userCanUseFeature(featureUser, "advancedReports", options)) {
        throw new Error("AI assistant is available on Pro and Business plans.");
      }
      const context = this.getAiCommandContext(user, options);
      let provider = "local";
      let result = null;
      if (input.useLlm !== false) {
        try {
          const llm = await tryBuildAiCommandWithLlm({
            command,
            context,
            apiKey: options.openAiApiKey,
            model: options.openAiModel,
            fetchImpl: options.fetchImpl,
          });
          if (llm.used && llm.result) {
            provider = llm.provider || "openai";
            result = llm.result;
          }
        } catch (error) {
          if (input.requireLlm) throw error;
          provider = "local";
        }
      }
      if (!result) result = buildAiCommand(command, context);
      return this.finalizeAiCommandResult(user, input, options, result, provider);
    },

    async runAiAgentCommand(user, input = {}, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const command = String(input.command || "").trim();
      if (!command) throw new Error("Enter a command for the AI Agent.");
      const wantsDraftCreation = input.createDraft === true;
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, wantsDraftCreation ? "writeRecords" : "read");
      const featureOptions = {
        ...options,
        workspaceOwnerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      };
      const featureUser = workspace.owner;
      if (!this.userCanUseFeature(featureUser, "aiInvoiceAssist", featureOptions)
        && !this.userCanUseFeature(featureUser, "aiPoAssist", featureOptions)
        && !this.userCanUseFeature(featureUser, "advancedReports", featureOptions)) {
        throw new Error("AI Agent is available on Pro and Business plans.");
      }
      this.enforceAiQuota(featureUser, featureOptions, true);
      const plan = this.getUserPlan(featureUser, featureOptions);
      const result = await runEazInvoiceAiAgent({
        api: this,
        user,
        input: {
          ...input,
          command,
          approvedDraft: undefined,
        },
        options: featureOptions,
      });
      await store.createAiUsageLog({
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
        actorUserId: user.id,
        plan: plan.plan,
        provider: result.provider || "local_agent",
        intent: result.intent || result.workflow || "agent",
        status: result.type || "analysis",
        command,
        billable: true,
      });
      return {
        ...result,
        quota: this.getAiQuota(featureUser, featureOptions),
      };
    },

    getAiUsageSummary(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const period = normalizeUsageMonth(options.month);
      const allLogs = store.listAiUsageLogsForUser(user);
      const periodLogs = allLogs
        .filter((entry) => String(entry.createdAt || "").slice(0, 7) === period)
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      return {
        period,
        reset: {
          cadence: "monthly",
          nextResetAt: nextMonthlyResetDate(period),
        },
        quota: this.getAiQuota(user, { ...options, month: period }),
        summary: summarizeAiLogs(periodLogs),
        history: periodLogs.slice(0, 50),
      };
    },

    getAdminAiUsageSummary(user, options = {}) {
      if (!user || user.role !== "admin") throw new Error("Forbidden");
      const period = normalizeUsageMonth(options.month);
      const periodLogs = store.listAiUsageLogsForUser(user)
        .filter((entry) => String(entry.createdAt || "").slice(0, 7) === period);
      const groups = {};
      periodLogs.forEach((entry) => {
        const ownerUserId = entry.ownerUserId || "unknown";
        if (!groups[ownerUserId]) {
          const owner = ownerUserId === "unknown" ? null : store.getUserById(ownerUserId);
          groups[ownerUserId] = {
            ownerUserId,
            name: owner?.name || "Unknown user",
            email: owner?.email || "",
            logs: [],
            latestAt: entry.createdAt || "",
          };
        }
        groups[ownerUserId].logs.push(entry);
        if (String(entry.createdAt || "") > String(groups[ownerUserId].latestAt || "")) {
          groups[ownerUserId].latestAt = entry.createdAt || "";
        }
      });
      return {
        period,
        reset: {
          cadence: "monthly",
          nextResetAt: nextMonthlyResetDate(period),
        },
        summary: summarizeAiLogs(periodLogs),
        users: Object.values(groups)
          .map((group) => ({
            ownerUserId: group.ownerUserId,
            name: group.name,
            email: group.email,
            latestAt: group.latestAt,
            summary: summarizeAiLogs(group.logs),
          }))
          .sort((a, b) => String(b.latestAt || "").localeCompare(String(a.latestAt || ""))),
      };
    },

    createUser(input) {
      return store.createUser(input);
    },

    listUsers() {
      return store.listUsers();
    },

    getUserById(id) {
      return store.getUserById(id);
    },

    getUserByEmail(email) {
      return store.getUserByEmail(email);
    },

    getUsersByEmail(email) {
      return store.getUsersByEmail(email);
    },

    updateUserAuthDetails(userId, updates) {
      return store.updateUserAuthDetails(userId, updates);
    },

    updateUserProfile(userId, updates) {
      return store.updateUserProfile(userId, updates);
    },

    createSubscription(input) {
      if (subscriptionRepository) return subscriptionRepository.createLifecycle(input);
      return store.createSubscription(input);
    },

    async createVerifiedSubscription(input) {
      if (subscriptionRepository) {
        const result = await subscriptionRepository.applyVerifiedPayment(input);
        return result.subscription;
      }
      return store.createSubscription(input);
    },

    async createVerifiedSubscriptionWithProviderEvent(input, event) {
      if (subscriptionRepository) return subscriptionRepository.applyVerifiedPaymentWithEvent(input, event);
      return { subscription: store.createSubscription(input), duplicate: false };
    },

    async recordProviderEventOutcome(input) {
      if (!providerEventRepository) return null;
      return providerEventRepository.recordOutcome(input);
    },

    async findSubscriptionByGatewayReference(input) {
      if (subscriptionRepository) return subscriptionRepository.findByGatewayReference(input);
      return store.listSubscriptions().find((entry) => (
        (input.gatewayOrderId && entry.gatewayOrderId === input.gatewayOrderId)
        || (input.gatewayPaymentId && entry.gatewayPaymentId === input.gatewayPaymentId)
      )) || null;
    },

    createBillingOrder(input) {
      return store.createBillingOrder(input);
    },

    getBillingOrderByGatewayOrderId(gatewayOrderId) {
      return store.getBillingOrderByGatewayOrderId(gatewayOrderId);
    },

    updateBillingOrder(gatewayOrderId, updates) {
      return store.updateBillingOrder(gatewayOrderId, updates);
    },

    listBillingOrders() {
      return store.listBillingOrders();
    },

    createReport(input) {
      const business = input.businessId ? store.getBusinessById(input.businessId) : null;
      return store.createReport({
        ...input,
        ownerUserId: business?.ownerUserId || input.ownerUserId || input.workspaceOwnerUserId || null,
        businessId: business?.id || input.businessId || null,
      });
    },

    listSubscriptions() {
      return store.listSubscriptions();
    },

    listSubscriptionsForUser(user) {
      return user ? store.listSubscriptionsForUser(user.id) : [];
    },

    async getAuthoritativeSubscription(id) {
      if (subscriptionRepository) return subscriptionRepository.findById(id);
      return store.getSubscription(id);
    },

    getSubscription(id) {
      return store.getSubscription(id);
    },

    updateSubscription(id, updates = {}) {
      if (subscriptionRepository) return subscriptionRepository.updateLifecycle(id, updates);
      return store.updateSubscription(id, updates);
    },

    cancelSubscription(id, input = {}) {
      if (subscriptionRepository) return subscriptionRepository.updateLifecycle(id, {
        status: "cancelled",
        expiresAt: input.expiresAt || new Date().toISOString(),
        cancelledAt: input.cancelledAt || new Date().toISOString(),
        cancellationReason: input.reason || input.cancellationReason || "",
      });
      return store.cancelSubscription(id, input);
    },

    renewSubscription(id, input = {}) {
      if (subscriptionRepository) return subscriptionRepository.updateLifecycle(id, {
        ...input,
        status: "active",
        expiresAt: input.expiresAt,
        renewedAt: new Date().toISOString(),
      });
      return store.renewSubscription(id, input);
    },

    expireSubscriptions(now) {
      if (subscriptionRepository) throw new Error("PostgreSQL expiry requires an explicit subscription selection.");
      return store.expireSubscriptions(now);
    },

    async expireAuthoritativeSubscription(id, now, options = {}) {
      if (!subscriptionRepository) return this.expireSubscriptions(now);
      return subscriptionRepository.expireOne(id, now, {
        reconciliationReady: options.reconciliationReady === true,
      });
    },

    listMonetization() {
      return store.listMonetization();
    },

    listReports(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) {
        return store.listReportsForUser(null).filter((report) => report.businessId === workspace.businessId || report.ownerUserId === workspace.ownerUserId);
      }
      return store.listReportsForUser(workspace.owner);
    },

    summarizePostgresReports(user, filters = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, filters, "read");
      return summarizePostgresReports(workspace.owner, { ...filters, actorUserId: user.id, identityRepository });
    },

    summarizeMonetization() {
      return store.summarizeMonetization();
    },

    listInvoices(user, options = {}) {
      if (invoiceRepository && options.businessId && user?.id) return invoiceRepository.list({ businessId: options.businessId, actorUserId: user.id, archived: options.archived || options.archive || "" });
      requireFinancialDataPlane("Invoice reads");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const archivedMode = String(options.archived || options.archive || "").toLowerCase();
      const includeArchived = archivedMode === "all" || options.includeArchived === true;
      const archivedOnly = archivedMode === "true" || archivedMode === "only" || options.archivedOnly === true;
      const visible = workspace.businessId
        ? store.listInvoices().filter((invoice) => invoice.businessId === workspace.businessId || invoice.ownerUserId === workspace.ownerUserId)
        : store.listInvoicesForUser(workspace.owner);
      return visible.filter((invoice) => {
        const isArchived = Boolean(invoice.archivedAt);
        if (archivedOnly) return isArchived;
        if (includeArchived) return true;
        return !isArchived;
      });
    },

    getInvoice(id, user, options = {}) {
      if (invoiceRepository && options.businessId && user?.id) return invoiceRepository.get({ id, businessId: options.businessId, actorUserId: user.id });
      requireFinancialDataPlane("Invoice reads");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const invoice = store.listInvoices().find((entry) => entry.id === id);
      if (workspace.businessId && invoice && (invoice.businessId === workspace.businessId || invoice.ownerUserId === workspace.ownerUserId)) return invoice;
      return store.getInvoice(id, workspace.owner);
    },
    getInvoiceOutstandingAmount(id, user, options = {}) {
      if (invoiceRepository && options.businessId && user?.id) return invoiceRepository.outstanding({ id, businessId: options.businessId, actorUserId: user.id });
      requireFinancialDataPlane("Invoice balance reads");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.getInvoiceOutstandingAmount(id, {
        businessId: workspace.businessId || options.businessId || null,
        workspaceOwnerUserId: workspace.ownerUserId || options.workspaceOwnerUserId || null,
      });
    },
    updateInvoice(id, updates, options = {}) {
      if (invoiceRepository && options.businessId && options.user?.id) return invoiceRepository.update({ id, updates, businessId: options.businessId, actorUserId: options.user.id });
      requireFinancialDataPlane("Invoice updates");
      const actor = options.user || (updates.actorUserId ? store.getUserById(updates.actorUserId) : null);
      const current = store.getInvoice(id);
      const workspace = this.resolveRecordsWorkspaceAccess(actor || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: updates.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
      }, "writeRecords");
      const visible = this.getInvoice(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.updateInvoice(id, updates, this.getUserPlanLimits(workspace.owner, options));
    },
    finalizeInvoice(id, updates = {}, options = {}) {
      requireFinancialDataPlane("Invoice finalization");
      const actor = options.user || (updates.actorUserId ? store.getUserById(updates.actorUserId) : null);
      const current = store.getInvoice(id);
      const workspace = this.resolveRecordsWorkspaceAccess(actor || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: updates.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
        businessId: updates.businessId || options.businessId || current?.businessId || null,
      }, "writeRecords");
      const visible = this.getInvoice(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.finalizeInvoice(id, {
        ...updates,
        businessId: workspace.businessId,
      }, this.getUserPlanLimits(workspace.owner, options));
    },
    deleteInvoice(id, user, options = {}) {
      requireFinancialDataPlane("Invoice deletion");
      const current = store.getInvoice(id);
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current?.ownerUserId,
      }, "writeRecords");
      const visible = this.getInvoice(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.deleteInvoice(id, visible.ownerUserId ? store.getUserById(visible.ownerUserId) : workspace.owner);
    },
    archiveInvoice(id, input = {}, options = {}) {
      requireFinancialDataPlane("Invoice archival");
      const actor = options.user || (input.actorUserId ? store.getUserById(input.actorUserId) : null);
      const current = store.getInvoice(id);
      if (current?.businessId && (input.businessId || options.businessId) && current.businessId !== (input.businessId || options.businessId)) {
        throw new Error("Invoice does not belong to this business.");
      }
      const workspace = this.resolveRecordsWorkspaceAccess(actor || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
        businessId: input.businessId || options.businessId || current?.businessId || null,
      }, "writeRecords");
      const visible = this.getInvoice(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.archiveInvoice(id, input, actor || workspace.owner);
    },
    restoreInvoice(id, input = {}, options = {}) {
      requireFinancialDataPlane("Invoice restoration");
      const actor = options.user || (input.actorUserId ? store.getUserById(input.actorUserId) : null);
      const current = store.getInvoice(id);
      if (current?.businessId && (input.businessId || options.businessId) && current.businessId !== (input.businessId || options.businessId)) {
        throw new Error("Invoice does not belong to this business.");
      }
      const workspace = this.resolveRecordsWorkspaceAccess(actor || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
        businessId: input.businessId || options.businessId || current?.businessId || null,
      }, "writeRecords");
      const visible = this.getInvoice(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.restoreInvoice(id, input, actor || workspace.owner);
    },
    recordInvoicePayment(id, input = {}, options = {}) {
      requireFinancialDataPlane("Invoice payments");
      const current = store.getInvoice(id);
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
      }, "writeRecords");
      const visible = this.getInvoice(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.recordInvoicePayment(id, input);
    },
    recordCustomerReceipt(input = {}, options = {}) {
      requireFinancialDataPlane("Customer receipts");
      const customer = store.getCustomer(input.customerId);
      if (!customer) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(
        options.user || (customer.ownerUserId ? store.getUserById(customer.ownerUserId) : null),
        {
          ...options,
          workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || customer.ownerUserId,
          businessId: input.businessId || options.businessId || customer.businessId || null,
        },
        "writeRecords",
      );
      return store.recordCustomerReceipt({
        ...input,
        businessId: workspace.businessId || customer.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || customer.ownerUserId,
      });
    },
    createInvoicePaymentLink(id, input = {}, options = {}) {
      requireFinancialDataPlane("Invoice payment links");
      const invoice = store.getInvoice(id);
      if (invoice && !["draft", "deleted", "cancelled", "void"].includes(String(invoice.status || "").toLowerCase())) {
        const workspace = this.resolveRecordsWorkspaceAccess(options.user || input.user || (invoice.ownerUserId ? store.getUserById(invoice.ownerUserId) : null), {
          ...options,
          workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || invoice.ownerUserId,
        }, "writeRecords");
        const visible = this.getInvoice(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
        if (!visible) return null;
        this.requireFeature(workspace.owner, "razorpayCollections", options);
      }
      return store.createInvoicePaymentLink(id, input);
    },
    createPayment(input = {}, options = {}) {
      if (paymentRepository && options.businessId && options.user?.id) return paymentRepository.create({ ...input, businessId: options.businessId, actorUserId: options.user.id });
      requireFinancialDataPlane("Payment creation");
      return store.recordGatewayPayment(input);
    },
    getPayment(id, user, options = {}) {
      if (paymentRepository && options.businessId && user?.id) return paymentRepository.get({ id, businessId: options.businessId, actorUserId: user.id });
      requireFinancialDataPlane("Payment reads");
      return store.listPaymentsForUser(null).find((entry) => entry.id === id) || null;
    },
    recordGatewayPayment(input) {
      return store.recordGatewayPayment(input);
    },
    listPayments(user, options = {}) {
      if (paymentRepository && options.businessId && user?.id) return paymentRepository.list({ businessId: options.businessId, actorUserId: user.id });
      requireFinancialDataPlane("Payment reads");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) {
        return store.listPaymentsForUser(null).filter((payment) => payment.businessId === workspace.businessId || payment.ownerUserId === workspace.ownerUserId);
      }
      return store.listPaymentsForUser(workspace.owner);
    },
    listPaymentAllocations(user, options = {}) {
      if (paymentRepository && options.businessId && user?.id) return paymentRepository.listAllocations({ businessId: options.businessId, actorUserId: user.id });
      requireFinancialDataPlane("Payment-allocation reads");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listPaymentAllocations({
        ...options,
        businessId: workspace.businessId || options.businessId || null,
        ownerUserId: workspace.ownerUserId || null,
      });
    },
    createPaymentAllocation(input = {}, options = {}) {
      if (paymentRepository && options.businessId && options.user?.id) return paymentRepository.allocate({ ...input, businessId: options.businessId, actorUserId: options.user.id });
      requireFinancialDataPlane("Payment allocations");
      const payment = store.listPaymentsForUser(null).find((entry) => entry.id === input.paymentId);
      if (!payment) throw new Error("Payment is required for allocation.");
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (payment.ownerUserId ? store.getUserById(payment.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || payment.ownerUserId,
        businessId: input.businessId || options.businessId || payment.businessId || null,
      }, "writeRecords");
      return store.createPaymentAllocation({
        ...input,
        businessId: workspace.businessId || payment.businessId,
        actorUserId: options.user?.id || input.actorUserId || "",
      });
    },
    reversePaymentAllocation(id, input = {}, options = {}) {
      requireFinancialDataPlane("Payment-allocation reversals");
      const allocation = store.listPaymentAllocations({ includeReversed: true }).find((entry) => entry.id === id);
      if (!allocation) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (allocation.ownerUserId ? store.getUserById(allocation.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || allocation.ownerUserId,
        businessId: input.businessId || options.businessId || allocation.businessId || null,
      }, "writeRecords");
      return store.reversePaymentAllocation(id, {
        ...input,
        businessId: workspace.businessId || allocation.businessId,
        actorUserId: options.user?.id || input.actorUserId || "",
      });
    },
    getPaymentUnappliedAmount(id, options = {}) {
      requireFinancialDataPlane("Payment balance reads");
      const payment = store.listPaymentsForUser(null).find((entry) => entry.id === id);
      if (!payment) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (payment.ownerUserId ? store.getUserById(payment.ownerUserId) : null), {
        ...options,
        businessId: options.businessId || payment.businessId || null,
        workspaceOwnerUserId: options.workspaceOwnerUserId || payment.ownerUserId || null,
      }, "read");
      return store.getPaymentUnappliedAmount(id, { businessId: workspace.businessId || payment.businessId });
    },
    listPaymentRequests(user, options = {}) {
      requireFinancialDataPlane("Payment-request reads");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listPaymentRequests({
        ...options,
        businessId: workspace.businessId || options.businessId || null,
        workspaceOwnerUserId: workspace.ownerUserId || null,
        invoiceId: options.invoiceId || null,
      });
    },
    getPaymentRequest(id, user, options = {}) {
      requireFinancialDataPlane("Payment-request reads");
      const current = store.getPaymentRequest(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.workspaceOwnerUserId,
        businessId: options.businessId || current.businessId || null,
      }, "read");
      return store.getPaymentRequest(id, {
        businessId: workspace.businessId || current.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || current.workspaceOwnerUserId,
      });
    },
    getPublicPaymentRequest(token) {
      return store.getPublicPaymentRequest(token);
    },
    getPublicPaymentRequestAuthority(token) {
      return store.getPublicPaymentRequestAuthority(token);
    },
    preparePublicPaymentRequest(token) {
      return store.preparePublicPaymentRequest(token);
    },
    beginPaymentRequestProviderIntent(id, user, options = {}) {
      const current = store.getPaymentRequest(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.workspaceOwnerUserId,
        businessId: options.businessId || current.businessId || null,
      }, "writeRecords");
      return store.beginPaymentRequestProviderIntent(id, {
        businessId: workspace.businessId || current.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || current.workspaceOwnerUserId,
      });
    },
    bindPaymentRequestProviderIntent(id, user, input = {}, options = {}) {
      requireFinancialDataPlane("Provider payment intents");
      const current = store.getPaymentRequest(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.workspaceOwnerUserId,
        businessId: options.businessId || current.businessId || null,
      }, "writeRecords");
      return store.bindPaymentRequestProviderIntent(id, {
        ...input,
        businessId: workspace.businessId || current.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || current.workspaceOwnerUserId,
      });
    },
    failPaymentRequestProviderIntent(id, user, input = {}, options = {}) {
      const current = store.getPaymentRequest(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.workspaceOwnerUserId,
        businessId: options.businessId || current.businessId || null,
      }, "writeRecords");
      return store.failPaymentRequestProviderIntent(id, {
        ...input,
        businessId: workspace.businessId || current.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || current.workspaceOwnerUserId,
      });
    },
    markPaymentRequestProviderIntentRecoveryRequired(id, user, input = {}, options = {}) {
      requireFinancialDataPlane("Provider payment recovery");
      const current = store.getPaymentRequest(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.workspaceOwnerUserId,
        businessId: options.businessId || current.businessId || null,
      }, "writeRecords");
      return store.markPaymentRequestProviderIntentRecoveryRequired(id, {
        ...input,
        businessId: workspace.businessId || current.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || current.workspaceOwnerUserId,
      });
    },
    recoverPaymentRequestProviderIntent(id, user, input = {}, options = {}) {
      const current = store.getPaymentRequest(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current.workspaceOwnerUserId,
        businessId: options.businessId || current.businessId || null,
      }, "writeRecords");
      return store.recoverPaymentRequestProviderIntent(id, {
        ...input,
        businessId: workspace.businessId || current.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || current.workspaceOwnerUserId,
      });
    },
    createPaymentRequest(input = {}, options = {}) {
      requireFinancialDataPlane("Payment requests");
      const invoice = store.getInvoice(input.invoiceId);
      if (!invoice) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (invoice.ownerUserId ? store.getUserById(invoice.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || invoice.ownerUserId,
        businessId: input.businessId || options.businessId || invoice.businessId || null,
      }, "writeRecords");
      const visible = this.getInvoice(invoice.id, workspace.owner, {
        workspaceOwnerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      });
      if (!visible) return null;
      return store.createPaymentRequest({
        ...input,
        invoiceId: invoice.id,
        businessId: workspace.businessId || invoice.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || invoice.ownerUserId,
      });
    },
    reissuePaymentRequest(invoiceId, input = {}, options = {}) {
      const invoice = store.getInvoice(invoiceId);
      if (!invoice) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (invoice.ownerUserId ? store.getUserById(invoice.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || invoice.ownerUserId,
        businessId: options.businessId || invoice.businessId || null,
      }, "writeRecords");
      const visible = this.getInvoice(invoice.id, workspace.owner, {
        workspaceOwnerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      });
      if (!visible) return null;
      return store.reissuePaymentRequest(invoice.id, {
        ...input,
        businessId: workspace.businessId || invoice.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || invoice.ownerUserId,
      });
    },
    cancelPaymentRequest(id, input = {}, options = {}) {
      requireFinancialDataPlane("Payment-request cancellation");
      const current = store.getPaymentRequest(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (current.workspaceOwnerUserId ? store.getUserById(current.workspaceOwnerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || current.workspaceOwnerUserId,
        businessId: input.businessId || options.businessId || current.businessId || null,
      }, "writeRecords");
      const visible = store.getPaymentRequest(id, {
        businessId: workspace.businessId || current.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || current.workspaceOwnerUserId,
      });
      if (!visible) return null;
      return store.cancelPaymentRequest(id, {
        ...input,
        businessId: workspace.businessId || current.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || current.workspaceOwnerUserId,
      });
    },
    completePaymentRequest(id, input = {}, options = {}) {
      const current = store.getPaymentRequest(id);
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (current.workspaceOwnerUserId ? store.getUserById(current.workspaceOwnerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || current.workspaceOwnerUserId,
        businessId: input.businessId || options.businessId || current.businessId || null,
      }, "writeRecords");
      return store.completePaymentRequest(id, {
        ...input,
        businessId: workspace.businessId || current.businessId,
        workspaceOwnerUserId: workspace.ownerUserId || current.workspaceOwnerUserId,
      });
    },
    completeVerifiedProviderPaymentAtomic(input = {}) {
      return store.completeVerifiedProviderPaymentAtomic(input);
    },
    ingestProviderEvent(input = {}) {
      return store.ingestProviderEvent(input);
    },
    getProviderRecoveryEvent(id, options = {}) {
      return store.getProviderRecoveryEvent(id, options);
    },
    markProviderEventVerified(id, input = {}) {
      return store.markProviderEventVerified(id, input);
    },
    claimProviderEvent(id, input = {}) {
      return store.claimProviderEvent(id, input);
    },
    updateProviderEvent(id, input = {}) {
      return store.updateProviderEvent(id, input);
    },
    listProviderRecoveryEvents(options = {}) {
      return store.listProviderRecoveryEvents(options);
    },
    listInvoicePayments(invoiceId) {
      requireFinancialDataPlane("Invoice payment reads");
      return store.listInvoicePayments(invoiceId);
    },

    reverseCustomerPayment(input = {}, options = {}) {
      if (paymentReversalRepository && options.businessId && options.user?.id) return paymentReversalRepository.reverseCustomerPayment({ ...input, businessId: options.businessId, actorUserId: options.user.id });
      requireFinancialDataPlane("Customer payment reversals");
      const payment = store.listPaymentsForUser(null).find((entry) => entry.id === input.originalPaymentId || entry.id === input.paymentId);
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (payment?.ownerUserId ? store.getUserById(payment.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || payment?.ownerUserId,
        businessId: input.businessId || options.businessId || payment?.businessId || null,
      }, "writeRecords");
      if (!payment || payment.businessId !== workspace.businessId || !payment.invoiceId) throw new Error("Customer payment not found in this business.");
      return store.createCustomerPaymentReversal({
        ...input,
        businessId: workspace.businessId,
        actorUserId: options.user?.id || input.actorUserId || "",
      });
    },

    reverseVendorPayment(input = {}, options = {}) {
      requireFinancialDataPlane("Vendor payment reversals");
      const payment = store.listPaymentsForUser(null).find((entry) => entry.id === input.originalPaymentId || entry.id === input.paymentId);
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (payment?.ownerUserId ? store.getUserById(payment.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || payment?.ownerUserId,
        businessId: input.businessId || options.businessId || payment?.businessId || null,
      }, "writeRecords");
      if (!payment || payment.businessId !== workspace.businessId || !payment.vendorBillId) throw new Error("Vendor payment not found in this business.");
      return store.createVendorPaymentReversal({
        ...input,
        businessId: workspace.businessId,
        actorUserId: options.user?.id || input.actorUserId || "",
      });
    },

    createCustomerRefund(input = {}, options = {}) {
      if (paymentReversalRepository && options.businessId && options.user?.id) return paymentReversalRepository.createCustomerRefund({ ...input, businessId: options.businessId, actorUserId: options.user.id });
      requireFinancialDataPlane("Customer refunds");
      const creditNote = store.getCreditNote(input.sourceCreditNoteId || input.creditNoteId);
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (creditNote?.ownerUserId ? store.getUserById(creditNote.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || creditNote?.ownerUserId,
        businessId: input.businessId || options.businessId || creditNote?.businessId || null,
      }, "writeRecords");
      if (!creditNote || creditNote.businessId !== workspace.businessId) throw new Error("Credit note not found in this business.");
      return store.createCustomerRefund({
        ...input,
        businessId: workspace.businessId,
        actorUserId: options.user?.id || input.actorUserId || "",
      });
    },

    createVendorRefund(input = {}, options = {}) {
      requireFinancialDataPlane("Vendor refunds");
      const vendorCredit = store.getVendorCredit(input.sourceVendorCreditId || input.vendorCreditId);
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (vendorCredit?.ownerUserId ? store.getUserById(vendorCredit.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || vendorCredit?.ownerUserId,
        businessId: input.businessId || options.businessId || vendorCredit?.businessId || null,
      }, "writeRecords");
      if (!vendorCredit || vendorCredit.businessId !== workspace.businessId) throw new Error("Vendor credit not found in this business.");
      return store.createVendorRefund({
        ...input,
        businessId: workspace.businessId,
        actorUserId: options.user?.id || input.actorUserId || "",
      });
    },

    listPurchaseOrders(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) {
        return store.listPurchaseOrdersForUser(null).filter((purchaseOrder) => purchaseOrder.businessId === workspace.businessId || purchaseOrder.ownerUserId === workspace.ownerUserId);
      }
      return store.listPurchaseOrdersForUser(workspace.owner);
    },

    getPurchaseOrder(id, user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const purchaseOrder = store.listPurchaseOrdersForUser(null).find((entry) => entry.id === id);
      if (workspace.businessId && purchaseOrder && (purchaseOrder.businessId === workspace.businessId || purchaseOrder.ownerUserId === workspace.ownerUserId)) return purchaseOrder;
      return store.getPurchaseOrder(id, workspace.owner);
    },
    updatePurchaseOrder(id, updates, options = {}) {
      const actor = options.user || (updates.actorUserId ? store.getUserById(updates.actorUserId) : null);
      const current = store.getPurchaseOrder(id);
      const workspace = this.resolveRecordsWorkspaceAccess(actor || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: updates.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
      }, "writeRecords");
      const visible = this.getPurchaseOrder(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.updatePurchaseOrder(id, updates, this.getUserPlanLimits(workspace.owner, options));
    },
    issuePurchaseOrder(id, updates = {}, options = {}) {
      const actor = options.user || (updates.actorUserId ? store.getUserById(updates.actorUserId) : null);
      const current = store.getPurchaseOrder(id);
      const workspace = this.resolveRecordsWorkspaceAccess(actor || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: updates.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
        businessId: updates.businessId || options.businessId || current?.businessId || null,
      }, "writeRecords");
      const visible = this.getPurchaseOrder(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.issuePurchaseOrder(id, {
        ...updates,
        businessId: workspace.businessId,
      }, this.getUserPlanLimits(workspace.owner, options));
    },
    recordPurchaseOrderPayment(id, input = {}, options = {}) {
      const current = store.getPurchaseOrder(id);
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
      }, "writeRecords");
      const visible = this.getPurchaseOrder(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.recordPurchaseOrderPayment(id, input);
    },
    listVendorBills(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) {
        return store.listVendorBillsForUser(null).filter((bill) => bill.businessId === workspace.businessId || bill.ownerUserId === workspace.ownerUserId);
      }
      return store.listVendorBillsForUser(workspace.owner);
    },
    getVendorBill(id, user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const bill = store.listVendorBillsForUser(null).find((entry) => entry.id === id);
      if (workspace.businessId && bill && (bill.businessId === workspace.businessId || bill.ownerUserId === workspace.ownerUserId)) return bill;
      return store.getVendorBill(id, workspace.owner);
    },
    updateVendorBill(id, updates = {}, options = {}) {
      const actor = options.user || (updates.actorUserId ? store.getUserById(updates.actorUserId) : null);
      const current = store.getVendorBill(id);
      const workspace = this.resolveRecordsWorkspaceAccess(actor || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: updates.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
        businessId: updates.businessId || options.businessId || current?.businessId || null,
      }, "writeRecords");
      const visible = this.getVendorBill(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.updateVendorBill(id, updates, this.getUserPlanLimits(workspace.owner, options));
    },
    recordVendorBillPayment(id, input = {}, options = {}) {
      const current = store.getVendorBill(id);
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
        businessId: input.businessId || options.businessId || current?.businessId || null,
      }, "writeRecords");
      const visible = this.getVendorBill(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.recordVendorBillPayment(id, input);
    },
    createExpense(user, input = {}, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      return store.createExpense({ ...input, businessId: workspace.businessId, actorUserId: user?.id || input.actorUserId || "" });
    },
    listExpenseCategories(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listExpenseCategoriesForBusiness(workspace.businessId, { includeInactive: options.includeInactive === true });
    },
    createExpenseCategory(user, input = {}, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      return store.createExpenseCategory({ ...input, businessId: workspace.businessId, actorUserId: user?.id || "" });
    },
    updateExpenseCategory(id, user, input = {}, options = {}) {
      const current = store.listExpenseCategoriesForBusiness(input.businessId || options.businessId || "", { includeInactive: true }).find((entry) => entry.id === id);
      const workspace = this.resolveRecordsWorkspaceAccess(user || (current?.createdByUserId ? store.getUserById(current.createdByUserId) : null), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.businessId || user?.id,
        businessId: input.businessId || options.businessId || current?.businessId || null,
      }, "writeRecords");
      if (!current || current.businessId !== workspace.businessId) return null;
      return store.updateExpenseCategory(id, { ...input, actorUserId: user?.id || "" });
    },
    listExpenses(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listExpensesForUser(workspace.owner, workspace.businessId);
    },
    getExpense(id, user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.getExpense(id, workspace.owner, workspace.businessId);
    },
    reverseExpense(id, input = {}, options = {}) {
      const current = store.getExpense(id, null, input.businessId || options.businessId || "");
      if (!current) return null;
      const workspace = this.resolveRecordsWorkspaceAccess(options.user || store.getUserById(current.ownerUserId), {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || current.ownerUserId,
        businessId: input.businessId || options.businessId || current.businessId,
      }, "writeRecords");
      if (!store.getExpense(id, workspace.owner, workspace.businessId)) return null;
      return store.reverseExpense(id, { ...input, businessId: workspace.businessId, actorUserId: options.user?.id || input.actorUserId || "" });
    },
    listCreditNotes(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) {
        return store.listCreditNotesForUser(null).filter((note) => note.businessId === workspace.businessId || note.ownerUserId === workspace.ownerUserId);
      }
      return store.listCreditNotesForUser(workspace.owner);
    },
    getCreditNote(id, user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const note = store.listCreditNotesForUser(null).find((entry) => entry.id === id);
      if (workspace.businessId && note && (note.businessId === workspace.businessId || note.ownerUserId === workspace.ownerUserId)) return note;
      return store.getCreditNote(id, workspace.owner);
    },
    updateCreditNote(id, updates = {}, options = {}) {
      const actor = options.user || (updates.actorUserId ? store.getUserById(updates.actorUserId) : null);
      const current = store.getCreditNote(id);
      const workspace = this.resolveRecordsWorkspaceAccess(actor || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: updates.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
        businessId: updates.businessId || options.businessId || current?.businessId || null,
      }, "writeRecords");
      const visible = this.getCreditNote(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.updateCreditNote(id, updates, this.getUserPlanLimits(workspace.owner, options));
    },
    listVendorCredits(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) {
        return store.listVendorCreditsForUser(null).filter((credit) => credit.businessId === workspace.businessId || credit.ownerUserId === workspace.ownerUserId);
      }
      return store.listVendorCreditsForUser(workspace.owner);
    },
    getVendorCredit(id, user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const credit = store.listVendorCreditsForUser(null).find((entry) => entry.id === id);
      if (workspace.businessId && credit && (credit.businessId === workspace.businessId || credit.ownerUserId === workspace.ownerUserId)) return credit;
      return store.getVendorCredit(id, workspace.owner);
    },
    updateVendorCredit(id, updates = {}, options = {}) {
      const actor = options.user || (updates.actorUserId ? store.getUserById(updates.actorUserId) : null);
      const current = store.getVendorCredit(id);
      const workspace = this.resolveRecordsWorkspaceAccess(actor || (current?.ownerUserId ? store.getUserById(current.ownerUserId) : null), {
        ...options,
        workspaceOwnerUserId: updates.workspaceOwnerUserId || options.workspaceOwnerUserId || current?.ownerUserId,
        businessId: updates.businessId || options.businessId || current?.businessId || null,
      }, "writeRecords");
      const visible = this.getVendorCredit(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.updateVendorCredit(id, updates, this.getUserPlanLimits(workspace.owner, options));
    },
    listPaymentReversals(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) return store.listPaymentReversalsForUser(null).filter((entry) => entry.businessId === workspace.businessId || entry.ownerUserId === workspace.ownerUserId);
      return store.listPaymentReversalsForUser(workspace.owner);
    },
    listCustomerRefunds(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) return store.listCustomerRefundsForUser(null).filter((entry) => entry.businessId === workspace.businessId || entry.ownerUserId === workspace.ownerUserId);
      return store.listCustomerRefundsForUser(workspace.owner);
    },
    listVendorPaymentReversals(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) return store.listVendorPaymentReversalsForUser(null).filter((entry) => entry.businessId === workspace.businessId || entry.ownerUserId === workspace.ownerUserId);
      return store.listVendorPaymentReversalsForUser(workspace.owner);
    },
    listVendorRefunds(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      if (workspace.businessId) return store.listVendorRefundsForUser(null).filter((entry) => entry.businessId === workspace.businessId || entry.ownerUserId === workspace.ownerUserId);
      return store.listVendorRefundsForUser(workspace.owner);
    },
    createBankAccount(user, input = {}, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      return store.createBankAccount({
        ...input,
        businessId: workspace.businessId,
      });
    },
    listBankAccounts(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listBankAccountsForUser(user, workspace.businessId);
    },
    getBankAccount(id, user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const account = store.getBankAccount(id, user, workspace.businessId);
      if (!account || (workspace.businessId && account.businessId !== workspace.businessId)) return null;
      return account;
    },
    importBankStatement(user, input = {}, options = {}) {
      const account = store.getBankAccount(input.bankAccountId, null);
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || account?.ownerUserId || user?.id,
        businessId: input.businessId || options.businessId || account?.businessId || null,
      }, "writeRecords");
      if (!account || account.businessId !== workspace.businessId) throw new Error("Bank account not found in this business.");
      return store.importBankStatementLines({
        ...input,
        businessId: workspace.businessId,
        actorUserId: user?.id || "",
      });
    },
    listBankStatementLines(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listBankStatementLinesForUser(user, workspace.businessId, options.bankAccountId || "");
    },
    suggestBankMatches(user, statementLineId, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const line = store.listBankStatementLinesForUser(user, workspace.businessId).find((entry) => entry.id === statementLineId);
      if (!line) return null;
      return store.suggestBankStatementMatches(statementLineId, { ...options, businessId: workspace.businessId });
    },
    confirmBankMatch(user, input = {}, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "writeRecords");
      const line = store.listBankStatementLinesForUser(user, workspace.businessId).find((entry) => entry.id === input.statementLineId);
      if (!line) throw new Error("Bank statement line not found in this business.");
      return store.confirmBankReconciliationMatch({
        ...input,
        businessId: workspace.businessId,
        actorUserId: user?.id || "",
      });
    },
    unmatchBankReconciliation(user, matchId, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "writeRecords");
      return store.unmatchBankReconciliation(matchId, {
        businessId: workspace.businessId,
        actorUserId: user?.id || "",
      });
    },
    getBankReconciliationSummary(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.getBankReconciliationSummary({ ...options, businessId: workspace.businessId });
    },
    updateBusinessTaxProfile(user, input = {}, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      return store.upsertBusinessTaxProfile({ ...input, businessId: workspace.businessId, actorUserId: user?.id || "" });
    },
    getBusinessTaxProfile(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      const profile = store.getBusinessTaxProfile(workspace.owner, workspace.businessId);
      if (!profile) throw new Error("Business tax profile not found.");
      return profile;
    },
    createTaxRegistration(user, input = {}, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      return store.createTaxRegistration({ ...input, businessId: workspace.businessId, actorUserId: user?.id || "" });
    },
    listTaxRegistrations(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listTaxRegistrationsForUser(workspace.owner, workspace.businessId);
    },
    createComplianceRuleSet(user, input = {}, options = {}) {
      this.resolveRecordsWorkspaceAccess(user, options, "writeRecords");
      return store.createComplianceRuleSet(input);
    },
    listComplianceRuleSets(user, options = {}) {
      this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listComplianceRuleSets(options);
    },
    createComplianceObligation(user, input = {}, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      return store.createComplianceObligation({ ...input, businessId: workspace.businessId });
    },
    updateComplianceObligation(user, obligationId, input = {}, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "writeRecords");
      return store.updateComplianceObligation(obligationId, { ...input, businessId: workspace.businessId });
    },
    getOrCreateAccountingPeriod(user, input = {}, options = {}) {
      const workspace = this.resolveAccountingWorkspace(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      if (companyDataPlane) return getOrCreateAccountingPeriodPostgres({ ...input, businessId: workspace.businessId }, { ...options, businessId: workspace.businessId, actorUserId: user?.id, companyDataPlane });
      return store.getOrCreateAccountingPeriod({ ...input, businessId: workspace.businessId });
    },
    listAccountingPeriods(user, options = {}) {
      if (!user?.id) throw new Error("Authentication required");
      const businessId = String(options.businessId || options.companyId || "").trim();
      if (!businessId) throw new Error("An explicit businessId is required for accounting-period access.");
      if (identityRepository && !companyDataPlane && !deps.accountingPeriodReadAdapter) throw new Error("PostgreSQL company data plane is required for accounting-period access.");
      if (deps.accountingPeriodReadAdapter) {
        return deps.accountingPeriodReadAdapter.listPeriods({ sessionToken: options.sessionToken, businessId });
      }
      if (companyDataPlane) return listAccountingPeriodsPostgres({ ...options, businessId, actorUserId: user.id, companyDataPlane });
      return store.listAccountingPeriodsForUser(user, businessId);
    },
    getAccountingPeriodReadiness(user, input = {}, options = {}) {
      const workspace = this.resolveAccountingWorkspace(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "read");
      if (companyDataPlane) return getAccountingPeriodReadinessPostgres({ ...input, businessId: workspace.businessId, actorUserId: user?.id || "" }, { ...options, businessId: workspace.businessId, actorUserId: user?.id, companyDataPlane });
      return store.periodReadiness({ ...input, businessId: workspace.businessId });
    },
    changeAccountingPeriodStatus(user, input = {}, options = {}) {
      const workspace = this.resolveAccountingWorkspace(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      if (companyDataPlane) return changeAccountingPeriodStatusPostgres({ ...input, businessId: workspace.businessId, actorUserId: user?.id || "" }, { ...options, businessId: workspace.businessId, actorUserId: user?.id, companyDataPlane });
      return store.changeAccountingPeriodStatus({ ...input, businessId: workspace.businessId, actorUserId: user?.id || "" });
    },
    createOpeningBalanceSet(user, input = {}, options = {}) {
      const workspace = this.resolveAccountingWorkspace(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      if (companyDataPlane) return createOpeningBalanceSetPostgres({ ...input, businessId: workspace.businessId, actorUserId: user?.id || "" }, { ...options, businessId: workspace.businessId, actorUserId: user?.id, companyDataPlane });
      return store.createOpeningBalanceSet({ ...input, businessId: workspace.businessId, actorUserId: user?.id || "" });
    },
    listOpeningBalanceSets(user, options = {}) {
      const workspace = this.resolveAccountingWorkspace(user, options, "read");
      if (companyDataPlane) return listOpeningBalanceSetsPostgres({ ...options, businessId: workspace.businessId, actorUserId: user?.id, companyDataPlane });
      return store.listOpeningBalanceSetsForUser(user, workspace.businessId);
    },
    updateOpeningBalanceSet(user, id, input = {}, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "writeRecords");
      if (companyDataPlane) throw new Error("Opening-balance updates are not yet migrated to PostgreSQL company-data-plane mode.");
      const visible = store.listOpeningBalanceSetsForUser(user, workspace.businessId).find((set) => set.id === id);
      if (!visible) throw new Error("Opening balance set not found in this business.");
      return store.updateOpeningBalanceSet(id, input);
    },
    getYearEndCloseReadiness(user, input = {}, options = {}) {
      requireFinancialDataPlane("Year-end reads");
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "read");
      return store.getYearEndCloseReadiness({ ...input, businessId: workspace.businessId });
    },
    previewYearEndClose(user, input = {}, options = {}) {
      requireFinancialDataPlane("Year-end previews");
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "read");
      return store.previewYearEndClose({ ...input, businessId: workspace.businessId });
    },
    executeYearEndClose(user, input = {}, options = {}) {
      requireFinancialDataPlane("Year-end closing");
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: input.workspaceOwnerUserId || options.workspaceOwnerUserId || user?.id,
        businessId: input.businessId || options.businessId || null,
      }, "writeRecords");
      return store.executeYearEndClose({ ...input, businessId: workspace.businessId, actorUserId: user?.id || "" });
    },
    reopenYearEndClose(user, closeId, input = {}, options = {}) {
      requireFinancialDataPlane("Year-end reopening");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "writeRecords");
      const visible = store.listYearEndClosesForUser(user, workspace.businessId).find((close) => close.id === closeId);
      if (!visible) throw new Error("Year-end close not found in this business.");
      return store.reopenYearEndClose(closeId, { ...input, businessId: workspace.businessId, actorUserId: user?.id || "" });
    },
    listFinancialYears(user, options = {}) {
      requireFinancialDataPlane("Financial-year reads");
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listFinancialYearsForUser(user, workspace.businessId);
    },
    listYearEndCloses(user, options = {}) {
      const workspace = this.resolveRecordsWorkspaceAccess(user, options, "read");
      return store.listYearEndClosesForUser(user, workspace.businessId);
    },
    deletePurchaseOrder(id, user, options = {}) {
      const current = store.getPurchaseOrder(id);
      const workspace = this.resolveRecordsWorkspaceAccess(user, {
        ...options,
        workspaceOwnerUserId: options.workspaceOwnerUserId || current?.ownerUserId,
      }, "writeRecords");
      const visible = this.getPurchaseOrder(id, workspace.owner, { workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
      if (!visible) return null;
      return store.deletePurchaseOrder(id, visible.ownerUserId ? store.getUserById(visible.ownerUserId) : workspace.owner);
    },

    listRestrictedUsers() {
      return store.listRestrictedUsers();
    },

    setUserRestriction(userId, updates) {
      return store.setUserRestriction(userId, updates);
    },

    setUserPermissions(userId, permissions) {
      return store.setUserPermissions(userId, permissions);
    },

    async getPersistenceStatus() {
      let postgres = {
        configured: hasPostgresConfig(),
        database: hasPostgresConfig() ? maskDatabaseUrl() : "",
        reachable: false,
        schemaCompatible: false,
        error: "",
      };
      if (hasPostgresConfig()) {
        try {
          const schema = await validatePostgresSchema();
          postgres = {
            ...postgres,
            reachable: true,
            schemaCompatible: schema.compatible,
            schema,
            ...(await describePostgresState()),
          };
        } catch (error) {
          postgres = {
            ...postgres,
            error: error.message,
          };
        }
      }
      const production = validateProductionConfig();
      return {
        persistence: describePersistence(),
        postgres,
        production,
        records: store.summarizeRecords(),
        warning: !production.valid && production.production
          ? "Production configuration has blocking issues. Do not accept production financial writes until resolved."
          : "Render disks are ephemeral unless persistent storage or an external database is configured. Verify this before production releases.",
      };
    },

    exportDataSnapshot() {
      return store.exportState();
    },
  };
}

export function createDefaultApi() {
  return createApi();
}
