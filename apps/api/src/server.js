import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { URL } from "node:url";
import { createApi } from "./index.js";
import { createLegacyFinancialStoreGuard } from "./legacy-financial-store-guard.js";
import { createStore } from "./store.js";
import {
  createCoreTableSyncPersistenceAdapter,
  createPostgresPersistenceAdapter,
  isCoreTableSyncEnabled,
  wantsPostgresStorage,
} from "./postgres-persistence-adapter.js";
import {
  listPostgresSubscriptionsForUser,
  summarizePostgresEntitlements,
  usePostgresEntitlements,
} from "./postgres-entitlements.js";
import {
  syncInvoicePaymentToCoreTables,
  syncInvoiceToCoreTable,
  syncBusinessWorkspaceToCoreTables,
  syncPurchaseOrderToCoreTable,
  syncSubscriptions,
} from "./postgres-core-sync.js";
import { createConfiguredSessionAdapter, hasPostgresConfig, validatePostgresConnection, validatePostgresSchema, withPostgresClient, withPostgresConnection, withPostgresTransaction } from "./postgres.js";
import { assertProductionConfig } from "./production-config.js";
import { createSecureStartupDependencies } from "./secure-startup.js";
import { createSessionStore } from "./session-store.js";
import { AuthorizationError, createAuthorizationResolver, createServerSessionVerifier, PERMISSIONS } from "./authorization-contract.js";
import { verifyDisposableDatabaseMarker } from "./e2e-bootstrap-guards.js";
import { recordGlobalSessionRevocationAudit } from "./global-security-audit.js";
import { createPostgresIdentityRepository } from "./postgres-identity-repository.js";
import { createPostgresCompanyProvisioner } from "./postgres-company-provisioner.js";
import { createPostgresBusinessSettingsRepository } from "./postgres-business-settings-repository.js";
import { classifyRazorpaySubscriptionEvent, isStaleSubscriptionEvent } from "./razorpay-event-transition-policy.js";
import { createPostgresSubscriptionRepository } from "./postgres-subscription-repository.js";
import { createPostgresProviderEventRepository } from "./postgres-provider-event-repository.js";
import { getFeatureRequirement, PLAN_CATALOG, resolvePlanUsageStatus } from "./plans.js";
import {
  normalizeCountry,
  normalizeEntityType,
  normalizeKycStatus,
  isIndividualEntity,
  REQUIREMENT_PURPOSES,
  resolveFeatureEligibility,
  resolveAccountActivationRequirements,
  resolveProfileRequirements,
} from "./profile-requirements.js";
import { sendSmtpMail } from "./smtp.js";
import { UploadValidationError, validateUploadInput } from "./upload-security.js";
import { createDocumentStorage, resolveUploadsRoot } from "./document-storage.js";
import { createDocumentService } from "./document-service.js";
import {
  deriveLegacyKycMetadataFromReferences,
  normalizeKycDocumentReferences,
  normalizeKycDocumentType,
} from "./kyc-document-authority.js";
import { generateBusinessDocumentPdfBytes } from "./business-document-pdf.js";
import { archiveAuthoritativeBusinessDocumentPdf, findArchivedBusinessDocument, resolveBusinessDocumentFileName, safePdfDownloadName } from "./business-document-archive.js";
import { createKycPersistenceService } from "./kyc-persistence-service.js";
import { createKycDecisionAuthority } from "./kyc-decision-authority.js";
import { createPostgresKycDecisionRepository } from "./postgres-kyc-decision-repository.js";
import { createAccountingPeriodReadAdapter } from "./accounting-period-read-adapter.js";
import { createAccountingPeriodWriteAdapters } from "./accounting-period-write-adapters.js";
import { createPostgresCapabilityBroker, createVersionedCapabilityRequester } from "./postgres-capability-broker.js";
import { createCompanyDataPlane } from "./company-data-plane.js";
import { loadSecureApiLocalEnv } from "./local-env-loader.js";

function normalizeCandidateAccountingPeriod(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("Restricted accounting-period operation returned an invalid result.");
  const value = (camel, snake = camel) => row[camel] !== undefined ? row[camel] : row[snake];
  const normalized = {
    id: value("id"),
    businessId: value("businessId", "business_id"),
    ownerUserId: value("ownerUserId", "owner_user_id"),
    financialYear: value("financialYear", "financial_year"),
    periodType: value("periodType", "period_type"),
    periodKey: value("periodKey", "period_key"),
    startDate: value("startDate", "start_date"),
    endDate: value("endDate", "end_date"),
    status: value("status"),
    notes: value("notes"),
  };
  for (const field of ["id", "businessId", "periodType", "periodKey", "status"]) {
    if (normalized[field] === undefined || normalized[field] === null || String(normalized[field]).trim() === "") throw new Error("Restricted accounting-period operation returned an incomplete result.");
  }
  if (normalized.notes === undefined) normalized.notes = "";
  return normalized;
}

loadSecureApiLocalEnv();

const ROOT = process.cwd();

function resolveUploadsDir() {
  return resolveUploadsRoot();
}

function getPublicAppUrl(req = null) {
  const configured = process.env.PUBLIC_APP_URL || process.env.APP_BASE_URL || "";
  if (configured) return configured.replace(/\/+$/, "");
  const host = req?.headers?.host || "localhost:3001";
  const proto = host.includes("localhost") || host.includes("127.0.0.1") ? "http" : "https";
  return `${proto}://${host}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sendDocumentPrintHtml(res, document, kind) {
  const isPurchase = kind === "purchase_order";
  const title = isPurchase
    ? (String(document.documentType || "po").toLowerCase() === "wo" ? "Work Order" : "Purchase Order")
    : "Tax Invoice";
  const number = isPurchase ? document.poNumber : document.invoiceNumber;
  const date = isPurchase ? document.poDate : document.invoiceDate;
  const rows = Array.isArray(document.items) ? document.items : [];
  const rowHtml = rows.map((item) => `
    <tr>
      <td>${escapeHtml(item.description || "-")}</td>
      <td>${escapeHtml(item.hsnSac || "-")}</td>
      <td>${escapeHtml(item.quantity ?? 0)}</td>
      <td>${escapeHtml(item.rate ?? 0)}</td>
      <td>${escapeHtml(item.discount ?? 0)}</td>
      <td>${escapeHtml(item.gstRate ?? document.taxRate ?? 0)}</td>
      <td>${escapeHtml(item.total ?? 0)}</td>
    </tr>
  `).join("");
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} ${escapeHtml(number || document.id)}</title>
  <style>
    body { color: #111827; font-family: Arial, sans-serif; margin: 32px; }
    header { border-bottom: 2px solid #111827; display: flex; justify-content: space-between; margin-bottom: 24px; padding-bottom: 16px; }
    h1 { font-size: 24px; margin: 0; text-transform: uppercase; }
    table { border-collapse: collapse; margin-top: 24px; width: 100%; }
    th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; }
    th { background: #f3f4f6; }
    .totals { margin-left: auto; margin-top: 24px; max-width: 320px; }
    .totals div { display: flex; justify-content: space-between; padding: 6px 0; }
    @media print { button { display: none; } body { margin: 0.5in; } }
  </style>
</head>
<body>
  <button onclick="window.print()">Print / Save as PDF</button>
  <header>
    <div>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(document.billToName || (isPurchase ? "Vendor" : "Customer"))}</p>
      <p>${escapeHtml(document.billToAddress || "")}</p>
    </div>
    <div>
      <p><strong>No:</strong> ${escapeHtml(number || "Unnumbered draft")}</p>
      <p><strong>Date:</strong> ${escapeHtml(date || "")}</p>
      <p><strong>Status:</strong> ${escapeHtml(document.status || "")}</p>
    </div>
  </header>
  <table>
    <thead><tr><th>Description</th><th>HSN/SAC</th><th>Qty</th><th>Rate</th><th>Discount</th><th>Tax %</th><th>Total</th></tr></thead>
    <tbody>${rowHtml || "<tr><td colspan=\"7\">No line items</td></tr>"}</tbody>
  </table>
  <section class="totals">
    <div><span>Subtotal</span><strong>${escapeHtml(document.subtotal ?? 0)}</strong></div>
    <div><span>Tax</span><strong>${escapeHtml(document.taxAmount ?? 0)}</strong></div>
    <div><span>Total</span><strong>${escapeHtml(document.total ?? 0)}</strong></div>
  </section>
</body>
</html>`;
  res.writeHead(200, securityHeaders({ "Content-Type": "text/html; charset=utf-8" }));
  res.end(html);
}

function fillInviteTemplate(template, values = {}) {
  return String(template || "")
    .replace(/\{\{\s*name\s*\}\}/gi, values.name || "there")
    .replace(/\{\{\s*businessName\s*\}\}/gi, values.businessName || "EazInvoice workspace")
    .replace(/\{\{\s*role\s*\}\}/gi, values.role || "viewer")
    .replace(/\{\{\s*loginUrl\s*\}\}/gi, values.loginUrl || "")
    .replace(/\{\{\s*inviteLink\s*\}\}/gi, values.inviteLink || "");
}

function businessSmtpReady(settings = {}) {
  return Boolean(
    settings.smtpHost
    && settings.smtpPort
    && settings.smtpUser
    && settings.smtpPass
    && settings.fromEmail
  );
}

function smtpNotConfiguredMessage(action = "send this email") {
  return `Business SMTP is not configured, so EazInvoice saved the record but could not ${action}. Configure SMTP in Business Workspace to enable external email delivery.`;
}

function publicSmtpErrorMessage(error, action = "send email") {
  const raw = String(error?.message || error || "SMTP delivery failed").replace(/[\r\n]+/g, " ").trim();
  if (/ENOTFOUND|getaddrinfo|not found/i.test(raw)) {
    return `Could not ${action}: SMTP host was not found. Check the host name, for example mail.privateemail.com.`;
  }
  if (/ECONNREFUSED|connection refused/i.test(raw)) {
    return `Could not ${action}: SMTP connection was refused. Check the host, port, and secure SMTP setting.`;
  }
  if (/timed out|ETIMEDOUT|timeout/i.test(raw)) {
    return `Could not ${action}: SMTP connection timed out. Check whether the mailbox provider allows this port.`;
  }
  if (/TLS|secureConnect|certificate|SSL/i.test(raw)) {
    return `Could not ${action}: SMTP TLS/SSL failed. For port 465 use secure SMTP; for port 587 usually leave secure SMTP off.`;
  }
  if (/AUTH|password|username|535|authentication|credential/i.test(raw)) {
    return `Could not ${action}: SMTP authentication failed. Check the full mailbox email and app password.`;
  }
  if (/recipient|RCPT/i.test(raw)) {
    return `Could not ${action}: recipient email was rejected by the SMTP server.`;
  }
  if (/sender|MAIL FROM/i.test(raw)) {
    return `Could not ${action}: sender email was rejected. The From email should normally match the SMTP username.`;
  }
  return `Could not ${action}: ${raw.slice(0, 240)}`;
}

function buildComplianceReminderMessage(emailSettings = {}, task = {}, recipient = "") {
  const businessName = emailSettings.senderName || "EazInvoice workspace";
  const complianceName = task.complianceName || task.id || "Compliance task";
  const dueDate = task.dueDate || task.dueDateLabel || "not set";
  const documents = Array.isArray(task.requiredDocuments) && task.requiredDocuments.length
    ? task.requiredDocuments.join(", ")
    : "As applicable";
  const lines = [
    "Hi,",
    "",
    `This is a compliance reminder from ${businessName}.`,
    "",
    `Task: ${complianceName}`,
    `Department: ${task.department || "Compliance"}`,
    `Due date: ${dueDate}`,
    `Responsible: ${task.responsiblePerson || "Not assigned"}`,
    `Required documents: ${documents}`,
    task.notes ? `Notes: ${task.notes}` : "",
    "",
    "Please review this task in your EazInvoice Business Workspace.",
    "",
    "EazInvoice",
  ];
  return {
    to: recipient,
    subject: `Compliance reminder: ${complianceName}`,
    text: lines.filter((line) => line !== "").join("\n"),
  };
}
function buildTeamInviteMessage(emailSettings = {}, member = {}, user = {}, req = null) {
  const appUrl = getPublicAppUrl(req);
  const loginUrl = `${appUrl}/apps/web/auth.html?tab=login`;
  const businessName = emailSettings.senderName || user.name || "EazInvoice";
  const text = fillInviteTemplate(
    emailSettings.inviteTemplate || "Hi {{name}},\n\n{{businessName}} has created a secure EazInvoice sub-user access for this email address as {{role}}.\n\nPlease sign up or log in using this same email address. No invite link is required.\n\nLogin page:\n{{loginUrl}}\n\nEazInvoice",
    {
      name: member.name,
      businessName,
      role: member.role,
      loginUrl,
    },
  );
  return {
    to: member.email,
    subject: emailSettings.inviteSubject || `EazInvoice access created for ${businessName}`,
    text,
  };
}

function buildApprovalNotificationMessage(emailSettings = {}, approval = {}, action = "created", actor = {}) {
  const businessName = emailSettings.senderName || actor.name || "EazInvoice workspace";
  const statusText = action === "decision"
    ? `marked as ${approval.status || "updated"}`
    : "created";
  const lines = [
    "Hi,",
    "",
    `An approval request has been ${statusText} in ${businessName}.`,
    "",
    `Document: ${approval.documentNumber || "Draft document"}`,
    `Type: ${String(approval.documentType || "invoice").replace(/_/g, " ")}`,
    `Status: ${approval.status || "pending"}`,
    approval.notes ? `Request notes: ${approval.notes}` : "",
    approval.decisionNotes ? `Decision notes: ${approval.decisionNotes}` : "",
    "",
    "Please review it in your EazInvoice Business Workspace.",
    "",
    "EazInvoice",
  ];
  return {
    subject: action === "decision"
      ? `Approval ${approval.status || "updated"}: ${approval.documentNumber || "Draft document"}`
      : `Approval requested: ${approval.documentNumber || "Draft document"}`,
    text: lines.filter((line) => line !== "").join("\n"),
  };
}

async function sendBusinessApprovalNotification(api, user, approval, body = {}, options = {}, action = "created", smtpSender = sendSmtpMail) {
  const deliverySettings = api.getBusinessEmailDeliverySettings(user, {
    previewPlan: options.previewPlan,
    workspaceOwnerUserId: body.workspaceOwnerUserId || approval.ownerUserId || null,
    companyId: body.companyId || approval.companyId || null,
  });
  if (!businessSmtpReady(deliverySettings)) {
    const result = {
      notificationStatus: "not_configured",
      notificationMessage: smtpNotConfiguredMessage("send approval notification emails"),
      notificationRecipient: "",
    };
    try {
      await api.recordBusinessEmailDelivery(user, {
        workspaceOwnerUserId: approval.ownerUserId || null,
        companyId: approval.companyId || null,
        status: result.notificationStatus,
        message: result.notificationMessage,
        recipient: result.notificationRecipient,
        action: "approval_notification",
      }, { ...options, permission: "approvals" });
    } catch (error) {
      throw error;
    }
    try {
      return api.recordApprovalNotification(user, approval.id, {
        status: result.notificationStatus,
        message: result.notificationMessage,
        recipient: result.notificationRecipient,
        workspaceOwnerUserId: approval.ownerUserId || null,
      }, options);
    } catch {
      return result;
    }
  }
  const owner = approval.ownerUserId ? api.getUserById(approval.ownerUserId) : null;
  const requester = approval.requestedByUserId ? api.getUserById(approval.requestedByUserId) : null;
  const fallbackRecipient = action === "decision"
    ? requester?.email
    : owner?.email;
  const recipient = String(
    body.notificationRecipient
    || fallbackRecipient
    || deliverySettings.replyToEmail
    || deliverySettings.fromEmail
    || user.email
    || "",
  ).trim();
  try {
    await smtpSender(deliverySettings, {
      to: recipient,
      ...buildApprovalNotificationMessage(deliverySettings, approval, action, user),
    });
    const result = {
      notificationStatus: "sent",
      notificationMessage: `Approval notification sent to ${recipient}`,
      notificationRecipient: recipient,
    };
    try {
      await api.recordBusinessEmailDelivery(user, {
        workspaceOwnerUserId: approval.ownerUserId || null,
        companyId: approval.companyId || null,
        status: result.notificationStatus,
        message: result.notificationMessage,
        recipient,
        action: "approval_notification",
      }, { ...options, permission: "approvals" });
    } catch (error) {
      throw error;
    }
    return api.recordApprovalNotification(user, approval.id, {
      status: result.notificationStatus,
      message: result.notificationMessage,
      recipient,
      workspaceOwnerUserId: approval.ownerUserId || null,
    }, options);
  } catch (error) {
    const result = {
      notificationStatus: "failed",
      notificationMessage: publicSmtpErrorMessage(error, "send approval notification"),
      notificationRecipient: recipient,
    };
    try {
      await api.recordBusinessEmailDelivery(user, {
        workspaceOwnerUserId: approval.ownerUserId || null,
        companyId: approval.companyId || null,
        status: result.notificationStatus,
        message: result.notificationMessage,
        recipient,
        action: "approval_notification",
      }, { ...options, permission: "approvals" });
    } catch (error) {
      throw error;
    }
    try {
      return api.recordApprovalNotification(user, approval.id, {
        status: result.notificationStatus,
        message: result.notificationMessage,
        recipient,
        workspaceOwnerUserId: approval.ownerUserId || null,
      }, options);
    } catch {
      return result;
    }
  }
}

function buildGatewayAttentionMessage(emailSettings = {}, user = {}, reason = "") {
  const businessName = emailSettings.senderName || user.name || "EazInvoice workspace";
  return {
    subject: "EazInvoice payment gateway needs attention",
    text: [
      "Hi,",
      "",
      `The payment gateway settings for ${businessName} need attention.`,
      "",
      reason || "Razorpay payment links are not fully ready. Check the key, secret, webhook secret, and payment link setting.",
      "",
      "Open Business Workspace > Business Razorpay Gateway to review the configuration.",
      "",
      "EazInvoice",
    ].join("\n"),
  };
}

function isValidEmailAddress(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function displayDocumentType(document = {}, fallback = "invoice") {
  if (fallback === "invoice") return "Tax Invoice";
  return String(document.documentType || "po").toLowerCase() === "wo" ? "Work Order" : "Purchase Order";
}

function documentNumber(document = {}, fallback = "invoice") {
  return document.invoiceNumber || document.poNumber || document.documentNumber || (fallback === "invoice" ? "Invoice" : "PO/WO");
}

function resolveDocumentRecipient(api, user, document = {}, type = "invoice", body = {}, options = {}) {
  const manualEmail = String(body.toEmail || body.recipientEmail || "").trim();
  if (manualEmail) {
    return {
      email: manualEmail,
      name: String(body.recipientName || document.billToName || "").trim(),
      source: "manual",
    };
  }
  if (type === "invoice" && document.customerId) {
    const customer = api.getCustomer(document.customerId, user, options);
    if (customer?.email) {
      return {
        email: String(customer.email).trim(),
        name: customer.name || customer.businessName || document.billToName || "",
        source: "customer",
      };
    }
  }
  if (type === "purchase_order" && document.vendorId) {
    const vendor = api.getVendor(document.vendorId, user, options);
    if (vendor?.email) {
      return {
        email: String(vendor.email).trim(),
        name: vendor.name || vendor.businessName || document.billToName || "",
        source: "vendor",
      };
    }
  }
  return {
    email: String(document.email || document.billToEmail || "").trim(),
    name: document.billToName || "",
    source: "document",
  };
}

function buildDocumentEmailMessage(req, document = {}, type = "invoice", recipient = {}, body = {}) {
  const appUrl = getPublicAppUrl(req);
  const isInvoice = type === "invoice";
  const label = displayDocumentType(document, isInvoice ? "invoice" : "purchase_order");
  const number = documentNumber(document, isInvoice ? "invoice" : "purchase_order");
  const amount = `${document.currency || "INR"} ${Number(document.total || 0).toFixed(2)}`;
  const date = document.invoiceDate || document.poDate || "-";
  const dueDate = document.dueDate || document.deliveryDate || "-";
  const status = String(document.paymentStatus || document.status || "created").replace(/_/g, " ");
  const path = isInvoice
    ? `/apps/web/invoice.html?invoice=${encodeURIComponent(document.id || "")}`
    : `/apps/web/invoice.html?type=po&po=${encodeURIComponent(document.id || "")}`;
  const note = String(body.note || body.message || "").trim();
  const lines = [
    `Hi ${recipient.name || "there"},`,
    "",
    `Please find the ${label.toLowerCase()} details from EazInvoice.`,
    "",
    `${label}: ${number}`,
    `Date: ${date}`,
    `Due/Delivery date: ${dueDate}`,
    `Amount: ${amount}`,
    `Status: ${status}`,
    "",
    note ? `Message: ${note}` : "",
    "",
    `View or print this document: ${appUrl}${path}`,
    "",
    "EazInvoice",
  ];
  return {
    to: recipient.email,
    subject: `${label} ${number} from EazInvoice`,
    text: lines.filter((line) => line !== "").join("\n"),
  };
}

function resolveDocumentEmailSettings(api, user, body = {}, options = {}) {
  try {
    const businessSettings = api.getBusinessEmailDeliverySettings(user, {
      previewPlan: options.previewPlan,
      workspaceOwnerUserId: body.workspaceOwnerUserId || options.workspaceOwnerUserId || null,
      companyId: body.companyId || options.companyId || null,
    });
    if (businessSmtpReady(businessSettings)) {
      return { settings: businessSettings, source: "business" };
    }
  } catch {}
  const appSettings = getAuthEmailSmtpSettings();
  if (authEmailSmtpReady(appSettings)) {
    return { settings: appSettings, source: "app" };
  }
  return { settings: {}, source: "none" };
}

function buildTeamActionMessage(emailSettings = {}, member = {}, action = "updated") {
  const businessName = emailSettings.senderName || "EazInvoice workspace";
  return {
    to: member.email,
    subject: `EazInvoice workspace access ${action}`,
    text: [
      "Hi,",
      "",
      `Your ${businessName} workspace access was ${action}.`,
      "",
      `Role: ${member.role || "viewer"}`,
      `Status: ${member.status || "active"}`,
      "",
      "Please log in with this same email address to continue.",
      "",
      "EazInvoice",
    ].join("\n"),
  };
}

async function sendBusinessOperationalEmail(api, user, body = {}, options = {}, smtpSender = sendSmtpMail, config = {}) {
  const deliverySettings = api.getBusinessEmailDeliverySettings(user, {
    previewPlan: options.previewPlan,
    workspaceOwnerUserId: body.workspaceOwnerUserId || config.ownerUserId || null,
    companyId: body.companyId || config.companyId || null,
  });
  const recipient = String(
    config.recipient
    || body.recipient
    || deliverySettings.replyToEmail
    || deliverySettings.fromEmail
    || user.email
    || "",
  ).trim();
  const deliveryAction = config.deliveryAction || "business_notification";
  const targetType = config.targetType || "business_settings";
  const targetId = config.targetId || "";
  const targetLabel = config.targetLabel || recipient;
  const actionPhrase = config.actionPhrase || "send business notification";
  if (!businessSmtpReady(deliverySettings)) {
    const message = smtpNotConfiguredMessage(actionPhrase);
    try {
      await api.recordBusinessEmailDelivery(user, {
        workspaceOwnerUserId: body.workspaceOwnerUserId || config.ownerUserId || null,
        companyId: body.companyId || config.companyId || null,
        status: "not_configured",
        message,
        recipient,
        action: deliveryAction,
      }, { previewPlan: options.previewPlan });
    } catch (error) {
      throw error;
    }
    if (typeof config.auditRecorder === "function") await config.auditRecorder(user, {
      ownerUserId: body.workspaceOwnerUserId || config.ownerUserId || user.id,
      companyId: body.companyId || config.companyId || null,
      category: "smtp",
      action: `smtp.${deliveryAction}`,
      outcome: "not_configured",
      targetType,
      targetId,
      targetLabel,
      message,
      metadata: { recipient, deliveryAction },
    }, { previewPlan: options.previewPlan }, `business-${deliveryAction}-not-configured-audit`);
    return { deliveryStatus: "not_configured", deliveryMessage: message, deliveryRecipient: recipient };
  }
  try {
    const message = typeof config.messageBuilder === "function"
      ? config.messageBuilder(deliverySettings, recipient)
      : config.message;
    await smtpSender(deliverySettings, {
      to: recipient,
      ...(message || { subject: "EazInvoice business notification", text: "Business notification from EazInvoice." }),
    });
    const deliveryMessage = config.successMessage || `Business notification sent to ${recipient}`;
    try {
      await api.recordBusinessEmailDelivery(user, {
        workspaceOwnerUserId: body.workspaceOwnerUserId || config.ownerUserId || null,
        companyId: body.companyId || config.companyId || null,
        status: "sent",
        message: deliveryMessage,
        recipient,
        action: deliveryAction,
      }, { previewPlan: options.previewPlan });
    } catch (error) {
      throw error;
    }
    if (typeof config.auditRecorder === "function") await config.auditRecorder(user, {
      ownerUserId: body.workspaceOwnerUserId || config.ownerUserId || user.id,
      companyId: body.companyId || config.companyId || null,
      category: "smtp",
      action: `smtp.${deliveryAction}`,
      outcome: "sent",
      targetType,
      targetId,
      targetLabel,
      message: deliveryMessage,
      metadata: { recipient, deliveryAction },
    }, { previewPlan: options.previewPlan }, `business-${deliveryAction}-sent-audit`);
    return { deliveryStatus: "sent", deliveryMessage, deliveryRecipient: recipient };
  } catch (error) {
    const deliveryMessage = publicSmtpErrorMessage(error, actionPhrase);
    try {
      await api.recordBusinessEmailDelivery(user, {
        workspaceOwnerUserId: body.workspaceOwnerUserId || config.ownerUserId || null,
        companyId: body.companyId || config.companyId || null,
        status: "failed",
        message: deliveryMessage,
        recipient,
        action: deliveryAction,
      }, { previewPlan: options.previewPlan });
    } catch (error) {
      throw error;
    }
    if (typeof config.auditRecorder === "function") await config.auditRecorder(user, {
      ownerUserId: body.workspaceOwnerUserId || config.ownerUserId || user.id,
      companyId: body.companyId || config.companyId || null,
      category: "smtp",
      action: `smtp.${deliveryAction}`,
      outcome: "failed",
      targetType,
      targetId,
      targetLabel,
      message: deliveryMessage,
      metadata: { recipient, deliveryAction },
    }, { previewPlan: options.previewPlan }, `business-${deliveryAction}-failed-audit`);
    return { deliveryStatus: "failed", deliveryMessage, deliveryRecipient: recipient };
  }
}

function dateOnly(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10);
}

function daysBetween(fromDate, toDate) {
  const from = new Date(`${dateOnly(fromDate)}T00:00:00.000Z`);
  const to = new Date(`${dateOnly(toDate)}T00:00:00.000Z`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return 0;
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

function hasBusinessNotificationRunToday(auditEvents = [], action, targetId, today) {
  const prefix = `smtp.${action}`;
  return auditEvents.some((event) => (
    String(event.action || "") === prefix
    && String(event.targetId || "") === String(targetId || "")
    && String(event.createdAt || "").startsWith(today)
  ));
}

function buildApprovalAgingMessage(emailSettings = {}, approval = {}, ageDays = 0) {
  const businessName = emailSettings.senderName || "EazInvoice workspace";
  return {
    subject: `Pending approval reminder: ${approval.documentNumber || "document"}`,
    text: [
      "Hi,",
      "",
      `This approval request in ${businessName} is still pending.`,
      "",
      `Document: ${approval.documentNumber || "Draft document"}`,
      `Type: ${String(approval.documentType || "invoice").replace(/_/g, " ")}`,
      `Pending for: ${ageDays} day${ageDays === 1 ? "" : "s"}`,
      approval.notes ? `Notes: ${approval.notes}` : "",
      "",
      "Please approve or reject it in Business Workspace.",
      "",
      "EazInvoice",
    ].filter((line) => line !== "").join("\n"),
  };
}

function buildBusinessDigestMessage(emailSettings = {}, digest = {}) {
  const businessName = emailSettings.senderName || "EazInvoice workspace";
  return {
    subject: `EazInvoice Business digest: ${digest.today}`,
    text: [
      "Hi,",
      "",
      `Here is the Business workspace digest for ${businessName}.`,
      "",
      `Compliance overdue: ${digest.complianceOverdue || 0}`,
      `Compliance upcoming: ${digest.complianceUpcoming || 0}`,
      `Pending approvals: ${digest.pendingApprovals || 0}`,
      `Gateway status: ${digest.gatewayStatus || "not configured"}`,
      `Team notices needing follow-up: ${digest.teamFollowUps || 0}`,
      "",
      "Open Business Workspace in EazInvoice for details.",
      "",
      "EazInvoice",
    ].join("\n"),
  };
}

function securityHeaders(extra = {}) {
  return {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Resource-Policy": "same-origin",
    ...extra,
  };
}

const DEFAULT_CORS_ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:5173",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
  "http://127.0.0.1:5173",
  "http://10.0.2.2:3001",
  "https://localhost",
  "capacitor://localhost",
  "ionic://localhost",
  "https://www.eazinvoice.com",
];

function parseCorsAllowedOrigins(value) {
  return String(value || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function configuredCorsAllowedOrigins(options = {}) {
  const configured = Array.isArray(options.corsAllowedOrigins)
    ? options.corsAllowedOrigins
    : parseCorsAllowedOrigins(options.corsAllowedOrigins || process.env.CORS_ALLOWED_ORIGINS);
  const publicUrl = process.env.EAZINVOICE_PUBLIC_URL ? [process.env.EAZINVOICE_PUBLIC_URL] : [];
  return new Set([...DEFAULT_CORS_ALLOWED_ORIGINS, ...publicUrl, ...configured]);
}

function corsHeadersForRequest(req, allowedOrigins) {
  const origin = String(req.headers.origin || "").trim();
  const headers = {
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Eazinvoice-Plan-Preview",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
  };
  if (origin && allowedOrigins.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers.Vary = "Origin";
  }
  return headers;
}

function sendJson(res, status, payload) {
  if (payload && typeof payload.then === "function") {
    payload
      .then((resolved) => sendJson(res, status, resolved))
      .catch((error) => sendJson(res, knownRequestErrorStatus(error), { error: error.message }));
    return;
  }
  res.writeHead(status, {
    ...securityHeaders(),
    "Content-Type": "application/json; charset=utf-8",
    ...(res.eazinvoiceCorsHeaders || {}),
  });
  res.end(JSON.stringify(payload));
}

function knownRequestErrorStatus(error) {
  if (error?.statusCode === 401) return 401;
  if (error?.statusCode === 403) return 403;
  if (error?.statusCode === 400) return 400;
  const message = String(error?.message || "");
  if (/Authentication required/i.test(message)) return 401;
  if (/access denied|team role cannot perform|Forbidden/i.test(message)) return 403;
  if (/available on|requires|upgrade|paid|standard|pro|business|plan/i.test(message)) return 402;
  return 500;
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8") || "{}"));
    req.on("error", reject);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8") || "{}";
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function parseJsonBody(raw) {
  return JSON.parse(raw || "{}");
}

function createOAuthStateStore() {
  const states = new Map();
  return {
    create(payload) {
      const state = `st_${Math.random().toString(36).slice(2, 10)}`;
      states.set(state, payload);
      return state;
    },
    consume(state) {
      const payload = states.get(state) ?? null;
      states.delete(state);
      return payload;
    },
  };
}

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function saveBase64File(input, options = {}) {
  const uploadsDir = String(options.uploadsDir || resolveUploadsDir()).trim() || resolveUploadsDir();
  await ensureDir(uploadsDir);
  const validated = validateUploadInput(input);
  const filePath = path.join(uploadsDir, validated.storedName);
  await fs.writeFile(filePath, validated.bytes, { flag: "wx" });
  return {
    storedName: validated.storedName,
    filePath: validated.filePath,
    mimeType: validated.mimeType,
  };
}

const ALLOWED_DOCUMENT_MIME_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"]);


function sanitizeStoredUploadName(value = "") {
  const normalized = String(value || "").trim().replace(/\\+/g, "/");
  const base = path.posix.basename(normalized);
  if (!base || base === "." || base === "..") return "";
  if (!/^[A-Za-z0-9._-]+$/.test(base)) return "";
  return base;
}

function resolveDocumentMimeType(document = {}, storedName = "") {
  const mime = String(document?.mimeType || "").trim().toLowerCase();
  if (ALLOWED_DOCUMENT_MIME_TYPES.has(mime)) return mime;
  const ext = String(storedName).toLowerCase();
  if (ext.endsWith(".pdf")) return "application/pdf";
  if (ext.endsWith(".png")) return "image/png";
  return "image/jpeg";
}

function kycLifecycleStatus(company = {}) {
  const normalized = normalizeKycStatus(company);
  if (normalized === "verified") return { kycStatus: "verified", reviewStatus: "approved" };
  if (normalized === "submitted") return { kycStatus: "pending", reviewStatus: "pending" };
  if (normalized === "rejected") return { kycStatus: "rejected", reviewStatus: "rejected" };
  return { kycStatus: "not_submitted", reviewStatus: "not_submitted" };
}

function companyHasKycSubmissionFields(body = {}) {
  const keys = [
    "panNumber",
    "aadhaarLast4",
    "aadhaarNumber",
    "address",
    "addressProof",
    "documentNames",
    "documentFiles",
    "kycDocuments",
    "taxId",
    "registrationNumber",
    "country",
    "kycCountry",
    "entityType",
    "gstNumber",
  ];
  return keys.some((key) => body[key] !== undefined);
}

function isKycSubmissionComplete(company = {}) {
  const requirements = resolveProfileRequirements({
    business: company,
    purpose: REQUIREMENT_PURPOSES.KYC_PAID_FEATURE,
  });
  return Boolean(requirements?.complete);
}

function resolveCompanyDocumentEntry(company = {}, index = 0, uploadsDir = resolveUploadsDir()) {
  const files = Array.isArray(company.documentFiles) ? company.documentFiles : [];
  const names = Array.isArray(company.documentNames) ? company.documentNames : [];
  const entry = files[index] || null;
  const storedName = sanitizeStoredUploadName(entry?.storedName || entry?.filePath || names[index] || "");
  if (!storedName) return null;
  const normalizedUploadsDir = path.resolve(uploadsDir);
  const filePath = path.resolve(path.join(normalizedUploadsDir, storedName));
  const relative = path.relative(normalizedUploadsDir, filePath);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return {
    source: "legacy",
    id: String(index),
    index,
    entry,
    storedName,
    filePath,
    exists: fsSync.existsSync(filePath),
    mimeType: resolveDocumentMimeType(entry, storedName),
    fileName: String(entry?.storedName || names[index] || storedName),
  };
}

async function resolveCompanyKycDocuments(company = {}, uploadsDir = resolveUploadsDir(), options = {}) {
  const api = options.api;
  const documentService = options.documentService;
  const references = normalizeKycDocumentReferences(company.kycDocuments || []);
  if (references.length) {
    const documents = [];
    for (const reference of references) {
      const document = api.getDocumentRecordById(reference.documentId);
      if (!document || String(document.businessId || "") !== String(company.businessId || "") || String(document.classification || "") !== "kyc") {
        documents.push({
          id: reference.documentId,
          documentId: reference.documentId,
          documentType: reference.documentType,
          fileName: reference.fileName || "KYC document",
          mimeType: reference.mimeType || "application/octet-stream",
          available: false,
          source: "registry",
        });
        continue;
      }

      if (options.reconcile !== false) {
        await documentService.reconcileDocument(document.id).catch(() => null);
      }
      const refreshed = api.getDocumentRecordById(document.id) || document;
      documents.push({
        id: refreshed.id,
        documentId: refreshed.id,
        documentType: reference.documentType,
        fileName: reference.fileName || refreshed.originalFilename || "KYC document",
        mimeType: refreshed.mimeType || reference.mimeType || "application/octet-stream",
        available: String(refreshed.status || "") === "available",
        source: "registry",
      });
    }
    return documents;
  }

  const files = Array.isArray(company.documentFiles) ? company.documentFiles : [];
  const names = Array.isArray(company.documentNames) ? company.documentNames : [];
  const count = Math.max(files.length, names.length);
  return Array.from({ length: count }, (_, index) => resolveCompanyDocumentEntry(company, index, uploadsDir))
    .filter(Boolean)
    .map((entry) => ({
      id: String(entry.index),
      documentId: "",
      documentType: "legacy",
      fileName: entry.fileName,
      mimeType: entry.mimeType,
      available: entry.exists,
      source: "legacy",
    }));
}

async function sanitizeAdminKycCompany(company = {}, uploadsDir = resolveUploadsDir(), options = {}) {
  const lifecycle = kycLifecycleStatus(company);
  return {
    id: company.id,
    name: company.name || company.legalName || "",
    legalName: company.legalName || "",
    entityType: company.entityType || "",
    country: normalizeCountry(company.country || company.kycCountry),
    kycCountry: normalizeCountry(company.kycCountry || company.country),
    panNumber: String(company.panNumber || "").trim(),
    aadhaarLast4: String(company.aadhaarLast4 || "").replace(/\D/g, "").slice(-4),
    address: company.address || "",
    addressProof: company.addressProof || "",
    kycStatus: lifecycle.kycStatus,
    reviewStatus: lifecycle.reviewStatus,
    reviewNotes: company.reviewNotes || "",
    reviewedAt: company.reviewedAt || "",
    verificationLabel: company.verificationLabel || "",
    verificationMethod: company.verificationMethod || "",
    submissionRevision: internationalReviewRevision(company),
    createdAt: company.createdAt || "",
    documents: await resolveCompanyKycDocuments(company, uploadsDir, options),
  };
}

async function resolveAuthoritativeKycDocumentsForSave({ body = {}, company = {}, businessId = "", user, api, documentService }) {
  const submitted = normalizeKycDocumentReferences(body.kycDocuments || []);
  if (!submitted.length) {
    if (Array.isArray(company.kycDocuments) && company.kycDocuments.length) {
      return normalizeKycDocumentReferences(company.kycDocuments);
    }
    return [];
  }

  const byId = new Map();
  for (const reference of submitted) {
    const record = api.getDocumentRecordById(reference.documentId);
    if (!record) {
      const error = new Error("Document not found");
      error.statusCode = 404;
      throw error;
    }
    if (String(record.businessId || "") !== String(businessId || "")) {
      const error = new Error("Document not found");
      error.statusCode = 404;
      throw error;
    }
    if (String(record.classification || "") !== "kyc") {
      const error = new Error("KYC document reference is invalid.");
      error.statusCode = 400;
      throw error;
    }

    await documentService.openDocumentForBusiness(record.id, { user, businessId }).catch((openError) => {
      const error = new Error(openError?.message || "Document is not available.");
      error.statusCode = Number(openError?.statusCode || 410);
      throw error;
    });

    const refreshed = api.getDocumentRecordById(record.id) || record;
    byId.set(refreshed.id, {
      documentId: refreshed.id,
      documentType: reference.documentType,
      fileName: reference.fileName || refreshed.originalFilename || "KYC document",
      mimeType: refreshed.mimeType || reference.mimeType || "application/octet-stream",
    });
  }
  return Array.from(byId.values());
}
function getAdminIdentity() {
  return {
    email: process.env.ADMIN_EMAIL || "support@eazinvoice.com",
    accessKey: process.env.ADMIN_ACCESS_KEY || "eazinvoice-admin",
  };
}

function getAdminEmails() {
  const configured = [
    getAdminIdentity().email,
    process.env.ADMIN_EMAILS || "",
    "info@eazinvoice.com",
    "support@eazinvoice.com",
  ];
  if (
    String(process.env.NODE_ENV || "").trim().toLowerCase() === "test"
    && String(process.env.EAZINVOICE_ENV || "").trim().toLowerCase() !== "production"
    && String(process.env.EAZINVOICE_E2E_AUTH || "").trim().toLowerCase() === "true"
  ) {
    configured.push("global-admin@eazinvoice.test");
  }
  return new Set(configured
    .flatMap((entry) => String(entry || "").split(","))
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean));
}

function usePostgresDashboardReports(options = {}) {
  const requested = options.reportsSource || process.env.EAZINVOICE_REPORTS_SOURCE || "";
  const normalized = String(requested).trim().toLowerCase();
  if (["runtime", "json", "local", "false", "off"].includes(normalized)) return false;
  if (normalized === "postgres") return true;
  return Boolean(options.tenantRuntimePool) && hasPostgresConfig();
}

  async function resolvePlanSummary(api, user, previewPlan, options = {}) {
    if (usePostgresEntitlements(options) || wantsPostgresStorage(options)) {
      try {
        const summary = await summarizePostgresEntitlements(user, {
          previewPlan,
          businessId: options.businessId,
          authoritativeFreeEntitlements: options.authoritativeFreeEntitlements === true,
          kycReader: options.authoritativeKycReader,
        });
        if (summary.available) return summary;
    } catch (error) {
        if (wantsPostgresStorage(options)) throw new Error("PostgreSQL subscription entitlements are unavailable.");
        console.warn("Postgres entitlement summary failed; falling back to runtime store.", error.message);
    }
      if (wantsPostgresStorage(options)) throw new Error("PostgreSQL subscription entitlements are unavailable.");
  }
    return api.getFreePlanSummary(user, { previewPlan });
  }

  async function resolveWriteEntitlement(api, user, previewPlan, options = {}, increments = {}) {
    const summary = await resolvePlanSummary(api, user, previewPlan, options);
    const nextUsage = {
      ...(summary.usage || {}),
    };
    Object.entries(increments).forEach(([key, value]) => {
      if (key === "invoiceItemsPerInvoice") {
        nextUsage[key] = Math.max(Number(nextUsage[key] || 0), Number(value || 0));
      } else {
        nextUsage[key] = Number(nextUsage[key] || 0) + Number(value || 0);
      }
    });
    const changedLimits = Object.fromEntries(
      Object.keys(increments).map((key) => [key, summary.limits?.[key] ?? Number.POSITIVE_INFINITY]),
    );
    const status = resolvePlanUsageStatus(nextUsage, changedLimits, { planLabel: summary.label || summary.plan || "active" });
    return {
      summary,
      limits: summary.limits || {},
      status,
      nextUsage,
    };
  }

  async function sendPlanLimitIfBlocked(res, api, user, previewPlan, options = {}, increments = {}) {
    const entitlement = await resolveWriteEntitlement(api, user, previewPlan, options, increments);
    if (!entitlement.status.allowed) {
      sendJson(res, 402, { error: entitlement.status.reason, plan: entitlement.summary.plan });
      return null;
    }
    return entitlement;
  }

async function resolveUserSubscriptions(api, user, options = {}) {
  if (usePostgresEntitlements(options) || wantsPostgresStorage(options)) {
    try {
      const result = await listPostgresSubscriptionsForUser(user.id);
      if (result.available) return result.subscriptions;
    } catch (error) {
      if (wantsPostgresStorage(options)) throw new Error("PostgreSQL subscription entitlements are unavailable.");
      console.warn("Postgres subscription list failed; falling back to runtime store.", error.message);
    }
    if (wantsPostgresStorage(options)) throw new Error("PostgreSQL subscription entitlements are unavailable.");
  }
  return api.listSubscriptions().filter((subscription) => subscription.userId === user.id);
}

function shouldSyncSubscriptionEntitlements(options = {}) {
  if (options.persist === false) return false;
  return Boolean(options.tenantRuntimePool) && (isCoreTableSyncEnabled(options) || usePostgresEntitlements(options));
}

function shouldSyncInvoicePaymentReports(options = {}) {
  if (options.persist === false) return false;
  return Boolean(options.tenantRuntimePool) && (isCoreTableSyncEnabled(options) || usePostgresDashboardReports(options));
}

function shouldSyncPurchaseOrderReports(options = {}) {
  if (options.persist === false) return false;
  return Boolean(options.tenantRuntimePool) && (isCoreTableSyncEnabled(options) || usePostgresDashboardReports(options));
}

async function syncSchedulerInvoiceReportRows(result, source = "recurring-scheduler") {
  if (!shouldSyncInvoicePaymentReports()) {
    return [];
  }
  const createdInvoices = [
    ...(result?.created || []),
    ...((result?.results || []).flatMap((entry) => entry.created || [])),
  ];
  const synced = [];
  for (const invoice of createdInvoices) {
    try {
      await syncInvoiceToCoreTable(invoice, {
        auditEvent: "invoice_report_synced",
        source,
      });
      synced.push({
        invoiceId: invoice.id,
        synced: true,
      });
    } catch (error) {
      synced.push({
        invoiceId: invoice.id,
        synced: false,
        error: error.message,
      });
    }
  }
  return synced;
}

function adminRoleForEmail(email) {
  return getAdminEmails().has(String(email || "").trim().toLowerCase());
}

async function getUniqueUserByEmail(api, email) {
  if (typeof api.findUserByEmail === "function") return api.findUserByEmail(email);
  const matches = api.getUsersByEmail(String(email || ""));
  if (matches.length > 1) {
    const error = new Error("Multiple accounts match this email. Use the account's verified sign-in identity.");
    error.code = "AMBIGUOUS_IDENTITY";
    error.statusCode = 409;
    throw error;
  }
  return matches[0] || null;
}

function adminPermissionsForEmail(email) {
  return adminRoleForEmail(email)
    ? ["admin", "subscriptions", "kyc-review", "account-control"]
    : [];
}

function getEmailOtpExpirySeconds() {
  const configured = Number(process.env.EMAIL_OTP_EXPIRES_SECONDS || 30);
  return Number.isFinite(configured) && configured > 0 ? configured : 30;
}

function getPublicBaseUrl() {
  const configured = String(process.env.PUBLIC_BASE_URL || "").trim();
  if (configured && !/^(undefined|null)$/i.test(configured)) return configured.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") return "https://www.eazinvoice.com";
  return "http://localhost:3001";
}

function isConfiguredAdminUser(user) {
  return Boolean(user?.email && adminRoleForEmail(user.email));
}

function hasKycReviewAuthority(user) {
  if (isConfiguredAdminUser(user)) return true;
  return Array.isArray(user?.permissions) && user.permissions.includes("kyc-review");
}

function getAdminPlanPreview(req, user) {
  if (!isConfiguredAdminUser(user)) return "";
  const requested = String(req.headers["x-eazinvoice-plan-preview"] || "").trim().toLowerCase();
  return PLAN_CATALOG[requested] ? requested : "";
}

function hasSubmittedKyc(company) {
  const requirement = resolveProfileRequirements({
    business: company,
    purpose: REQUIREMENT_PURPOSES.KYC_PAID_FEATURE,
  });
  return requirement.complete && requirement.submitted;
}

function isInternationalCompany(company = {}) {
  return normalizeCountry(company.country || company.kycCountry) !== "IN";
}

function internationalReviewRevision(company = {}) {
  return crypto.createHash("sha256").update(JSON.stringify({
    companyId: company.id || company.businessId || "",
    country: company.country || company.kycCountry || "",
    entityType: company.entityType || company.businessType || "",
    identifierFingerprint: crypto.createHash("sha256").update(String(company.taxId || company.registrationNumber || "")).digest("hex"),
    updatedAt: company.updatedAt || "",
    documentIds: normalizeKycDocumentReferences(company.kycDocuments || []).map((entry) => entry.documentId),
    documentNames: company.documentNames || [],
  })).digest("hex");
}

function hasVerifiedKyc(company) {
  return resolveProfileRequirements({
    business: company,
    purpose: REQUIREMENT_PURPOSES.KYC_PAID_FEATURE,
  }).verified;
}
async function evaluatePaidSubscriptionKycEligibility(api, user, { companyId = "", requireSpecificCompany = false, authoritativeKycStateRepository = null } = {}) {
  return evaluatePaidSubscriptionKycState(api, user, {
    companyId,
    requireSpecificCompany,
    requireVerified: true,
    missingStatusCode: 400,
    authoritativeKycStateRepository,
  });
}

async function evaluatePaidSubscriptionKycState(api, user, {
  companyId = "",
  requireSpecificCompany = false,
  requireVerified = false,
  missingStatusCode = 400,
  authoritativeKycStateRepository = null,
} = {}) {
  const companies = api.listCompanies(user);
  const normalizedCompanyId = String(companyId || "").trim();
  const scopedCompanies = requireSpecificCompany && normalizedCompanyId
    ? companies.filter((company) => company.id === normalizedCompanyId)
    : companies;

  if (!scopedCompanies.length) {
    return {
      ok: false,
      statusCode: missingStatusCode,
      code: "KYC_REQUIRED",
      error: "Complete verification to continue. KYC documents or identity/business verification are required to activate paid EazInvoice features.",
    };
  }

  const rejectedProfile = scopedCompanies.find((company) => company.kycStatus === "rejected" || company.reviewStatus === "rejected");
  if (rejectedProfile) {
    return {
      ok: false,
      statusCode: 403,
      error: "KYC documents were rejected. Update documents before choosing a paid plan.",
    };
  }

  const kycProfile = scopedCompanies.find((company) => hasSubmittedKyc(company));
  if (!kycProfile) {
    return {
      ok: false,
      statusCode: missingStatusCode,
      code: "KYC_REQUIRED",
      error: "Complete verification to continue. KYC documents or identity/business verification are required to activate paid EazInvoice features.",
    };
  }

  let verified = hasVerifiedKyc(kycProfile);
  if (requireVerified && authoritativeKycStateRepository?.getCompanyVerificationSnapshot) {
    const snapshot = await authoritativeKycStateRepository.getCompanyVerificationSnapshot({
      source: "server-authorized",
      userId: user?.id,
      businessId: kycProfile.businessId || kycProfile.id,
      actorType: "AUTOMATED_SERVICE",
      actorId: "feature-gate",
    });
    verified = Boolean(snapshot
      && snapshot.businessId === (kycProfile.businessId || kycProfile.id)
      && snapshot.currentState === "verified"
      && snapshot.source === "online_provider"
      && snapshot.evidenceValid === true
      && snapshot.consentValid === true
      && snapshot.manualOverride !== true);
  }
  if (requireVerified && !verified) {
    return {
      ok: false,
      statusCode: 409,
      code: "KYC_VERIFICATION_REQUIRED",
      error: "Complete verification to continue. Your submitted verification must be approved before paid features can be activated.",
    };
  }

  return {
    ok: true,
    companyId: kycProfile.id,
    company: kycProfile,
    verified,
  };
}

function normalizeKycCountry(value) {
  return normalizeCountry(value);
}

function isIndiaKycCountry(value) {
  return ["IN", "INDIA"].includes(normalizeKycCountry(value));
}

function isIndividualKycEntity(entityType) {
  return isIndividualEntity(entityType);
}

function normalizeAadhaarLast4(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits ? digits.slice(-4) : "";
}

function resolveKycDocumentType({ country, entityType }) {
  const india = isIndiaKycCountry(country);
  const individual = isIndividualKycEntity(entityType);
  if (india && individual) return "india-individual-pan-aadhaar-address-proof";
  if (india) return "india-company-pan-gst-address-proof";
  if (individual) return "international-individual-tax-id-address-proof";
  return "international-company-registration-tax-address-proof";
}

function validatePaidKycInput(body = {}) {
  const country = normalizeKycCountry(body.country || body.kycCountry);
  const entityType = normalizeEntityType(body.entityType || "company");
  const individual = isIndividualKycEntity(entityType);
  const india = isIndiaKycCountry(country);
  const aadhaarLast4 = normalizeAadhaarLast4(body.aadhaarLast4 || body.aadhaarNumber);

  const requirement = resolveProfileRequirements({
    business: {
      ...body,
      country,
      kycCountry: country,
      entityType,
      businessType: entityType,
      aadhaarLast4,
    },
    purpose: REQUIREMENT_PURPOSES.KYC_PAID_FEATURE,
  });

  const missingFields = new Set(requirement.missingFields || []);
  const missingAnyOf = Array.isArray(requirement.missingAnyOf) ? requirement.missingAnyOf : [];
  const hasMissingAnyOf = (fields = []) => missingAnyOf.some((group) => fields.every((field) => group.includes(field)));

  if (missingFields.has("address") || hasMissingAnyOf(["addressProof", "kycDocuments", "documentNames", "documentFiles"])) {
    return { ok: false, error: "KYC requires address and address proof or an uploaded document." };
  }
  if (india && individual && (missingFields.has("panNumber") || missingFields.has("aadhaarLast4"))) {
    return { ok: false, error: "India individual, freelancer, or consultant KYC requires PAN, Aadhaar last 4, address and address proof. GST is not required." };
  }
  if (india && !individual && hasMissingAnyOf(["panNumber", "gstNumber"])) {
    return { ok: false, error: "India company or group KYC requires company PAN or GST details." };
  }
  if (!india && individual && hasMissingAnyOf(["taxId", "kycDocuments", "documentNames", "documentFiles"])) {
    return { ok: false, error: "Non-India individual, freelancer, or consultant KYC requires a country tax ID/national ID or identity document." };
  }
  if (!india && !individual && hasMissingAnyOf(["registrationNumber", "taxId", "kycDocuments", "documentNames", "documentFiles"])) {
    return { ok: false, error: "Non-India company or group KYC requires business registration, tax ID, or company registration document." };
  }
  return {
    ok: true,
    country,
    entityType,
    aadhaarLast4,
    kycDocumentType: resolveKycDocumentType({ country, entityType }),
  };
}

function isPaidPlan(input) {
  return String(input.plan || "free").toLowerCase() !== "free" || Number(input.amount || 0) > 0;
}

function currentUserPlan(api, user) {
  const subscriptions = api.listSubscriptions()
    .filter((subscription) => subscription.userId === user.id)
    .slice()
    .reverse();
  return subscriptions.find((subscription) => String(subscription.status || "active").toLowerCase() === "active")
    || subscriptions[0]
    || { plan: "free", amount: 0, status: "active" };
}

function hasActivePaidPlan(api, user) {
  const plan = currentUserPlan(api, user);
  return isPaidPlan(plan) && String(plan.status || "active").toLowerCase() === "active";
}

function canManageSubscription(user, subscription) {
  if (!user || !subscription) return false;
  return isConfiguredAdminUser(user) || subscription.userId === user.id;
}

function hasPaidEntitlement(api, user, previewPlan = "") {
  return (previewPlan && previewPlan !== "free") || hasActivePaidPlan(api, user);
}

function hasStandardEntitlement(api, user, previewPlan = "") {
  return (previewPlan && previewPlan !== "free") || hasActivePaidPlan(api, user);
}

function sanitizeStandardInvoiceFeatures(api, user, previewPlan, body) {
  if (hasStandardEntitlement(api, user, previewPlan)) return body;
  return {
    ...body,
    recurringEnabled: false,
    recurringFrequency: "",
    recurringNextDate: "",
    hideEazinvoiceBranding: false,
  };
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const normalized = String(password || "");
  if (normalized.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }
  const hash = crypto.pbkdf2Sync(normalized, salt, 100000, 32, "sha256").toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  const [salt, expectedHash] = String(storedHash).split(":");
  if (!salt || !expectedHash) return false;
  const actualHash = crypto.pbkdf2Sync(String(password || ""), salt, 100000, 32, "sha256").toString("hex");
  return crypto.timingSafeEqual(Buffer.from(actualHash, "hex"), Buffer.from(expectedHash, "hex"));
}

function readRegistrant(body) {
  if (body.subscriberType !== "company") return null;
  const registrant = {
    name: String(body.registrantName || body.name || "").trim(),
    designation: String(body.registrantDesignation || "").trim(),
    email: String(body.registrantEmail || body.email || "").trim(),
    phone: normalizePhone(body.registrantPhone || body.phone),
  };
  if (!registrant.name || !registrant.designation || !registrant.email || registrant.phone.length < 10) {
    throw new Error("Company signup requires registrant name, designation, email, and mobile number");
  }
  return registrant;
}

function promoteAdmin(user) {
  if (!user || !adminRoleForEmail(user.email)) return user;
  const promoted = {
    ...user,
    role: "admin",
    permissions: ["admin", "subscriptions", "kyc-review", "account-control"],
    accountStatus: user.accountStatus || "active",
  };
  return promoted;
}

function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function getSupabaseAuthConfig() {
  return {
    url: String(process.env.SUPABASE_URL || process.env.SUPABASE_PROJECT_URL || "").replace(/\/+$/, ""),
    key: process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || "",
  };
}

function isSupabaseEmailOtpConfigured() {
  const config = getSupabaseAuthConfig();
  return Boolean(config.url && config.key);
}

function getAuthEmailSmtpSettings() {
  const smtpSecureRaw = String(process.env.EMAIL_SMTP_SECURE || process.env.SMTP_SECURE || "").trim().toLowerCase();
  const smtpPort = process.env.EMAIL_SMTP_PORT || process.env.SMTP_PORT || "";
  const secureFromPort = String(smtpPort).trim() === "465";
  return {
    senderName: process.env.EMAIL_SMTP_FROM_NAME || process.env.SMTP_FROM_NAME || "EazInvoice",
    fromEmail: process.env.EMAIL_SMTP_FROM || process.env.SMTP_FROM || process.env.EMAIL_SMTP_USER || process.env.SMTP_USER || "",
    replyToEmail: process.env.EMAIL_SMTP_REPLY_TO || process.env.SMTP_REPLY_TO || process.env.EMAIL_SMTP_FROM || process.env.SMTP_FROM || "",
    smtpHost: process.env.EMAIL_SMTP_HOST || process.env.SMTP_HOST || "",
    smtpPort,
    smtpUser: process.env.EMAIL_SMTP_USER || process.env.SMTP_USER || "",
    smtpPass: process.env.EMAIL_SMTP_PASS || process.env.SMTP_PASS || "",
    smtpSecure: smtpSecureRaw ? ["1", "true", "yes", "on"].includes(smtpSecureRaw) : secureFromPort,
  };
}

function authEmailSmtpReady(settings = getAuthEmailSmtpSettings()) {
  return Boolean(settings.smtpHost && settings.smtpPort && settings.smtpUser && settings.smtpPass && settings.fromEmail);
}

function buildAuthOtpEmail({ email, otp }) {
  return {
    to: email,
    subject: "EazInvoice verification code",
    text: [
      "Hi,",
      "",
      "Your EazInvoice verification code is:",
      "",
      otp,
      "",
      `This code expires in ${Math.ceil(getEmailOtpExpirySeconds() / 60)} minute(s). Do not share it with anyone.`,
      "",
      "EazInvoice",
    ].join("\n"),
  };
}

function publicEmailOtpErrorMessage(error) {
  const raw = String(error?.message || error || "").replace(/[\r\n]+/g, " ").trim();
  if (/rate limit/i.test(raw)) {
    return "Email OTP rate limit exceeded. Please wait a few minutes before requesting another code.";
  }
  if (/fallback also failed/i.test(raw)) {
    return "Supabase OTP failed and EazInvoice app SMTP fallback also failed. Check EMAIL_SMTP_* settings in Render.";
  }
  if (/app smtp is not configured/i.test(raw)) {
    return "EazInvoice app SMTP fallback is not configured. Add EMAIL_SMTP_HOST, EMAIL_SMTP_PORT, EMAIL_SMTP_USER, EMAIL_SMTP_PASS, EMAIL_SMTP_FROM, and EMAIL_SMTP_SECURE in Render.";
  }
  if (/magic link|send.*email|mailer|smtp|email/i.test(raw)) {
    return "EazInvoice could not send the OTP email. Check Supabase SMTP settings, or configure EazInvoice app SMTP environment variables for OTP fallback.";
  }
  return raw || "EazInvoice could not send the OTP email. Please try again.";
}

function publicAuthOtpDiagnostics(details = {}) {
  const diagnostics = {
    supabaseConfigured: isSupabaseEmailOtpConfigured(),
    appSmtpConfigured: authEmailSmtpReady(),
  };
  if (details.supabaseError) {
    diagnostics.supabaseStatus = "failed";
    diagnostics.supabaseMessage = publicEmailOtpErrorMessage(details.supabaseError);
  }
  if (details.appSmtpError) {
    diagnostics.appSmtpStatus = "failed";
    diagnostics.appSmtpMessage = publicEmailOtpErrorMessage(details.appSmtpError);
  } else if (diagnostics.appSmtpConfigured) {
    diagnostics.appSmtpStatus = "ready";
  } else {
    diagnostics.appSmtpStatus = "not_configured";
  }
  return diagnostics;
}

async function supabaseAuthRequest(pathname, body) {
  const config = getSupabaseAuthConfig();
  const response = await fetch(`${config.url}/auth/v1/${pathname}`, {
    method: "POST",
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.msg || payload.message || payload.error_description || payload.error || "Supabase email OTP request failed");
  }
  return payload;
}

async function requestSupabaseEmailOtp({ email, redirectTo = "" }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    throw new Error("Enter a valid email address for OTP verification");
  }
  await supabaseAuthRequest("otp", {
    email: normalizedEmail,
    create_user: true,
    ...(redirectTo ? { redirect_to: redirectTo } : {}),
  });
  return { email: normalizedEmail, expiresInSeconds: getEmailOtpExpirySeconds() };
}

async function requestAppSmtpEmailOtp({ emailOtps, email, mode, sender = sendSmtpMail }) {
  const settings = getAuthEmailSmtpSettings();
  if (!authEmailSmtpReady(settings)) {
    throw new Error("EazInvoice app SMTP is not configured for OTP fallback.");
  }
  const otp = emailOtps.request({ email, mode });
  await sender(settings, buildAuthOtpEmail({ email: otp.email, otp: otp.devOtp }), {
    heloName: "eazinvoice.com",
    timeoutMs: 12000,
  });
  return { ...otp, provider: "app-smtp" };
}

async function verifySupabaseEmailOtp({ email, otp }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  await supabaseAuthRequest("verify", {
    email: normalizedEmail,
    token: String(otp || "").trim(),
    type: "email",
  });
  return normalizedEmail;
}

function createEmailOtpStore() {
  const otps = new Map();
  return {
    request({ mode, email }) {
      const normalizedEmail = String(email || "").trim().toLowerCase();
      if (!normalizedEmail || !normalizedEmail.includes("@")) {
        throw new Error("Enter a valid email address for OTP verification");
      }
      const otp = String(crypto.randomInt(100000, 1000000));
      otps.set(normalizedEmail, {
        otp,
        mode: mode || "login",
        expiresAt: Date.now() + getEmailOtpExpirySeconds() * 1000,
        attempts: 0,
      });
      return { email: normalizedEmail, expiresInSeconds: getEmailOtpExpirySeconds(), devOtp: otp };
    },
    verify({ otp, mode, email }) {
      const normalizedEmail = String(email || "").trim().toLowerCase();
      const entry = otps.get(normalizedEmail);
      if (!entry || entry.expiresAt < Date.now()) {
        otps.delete(normalizedEmail);
        throw new Error("Email OTP has expired. Request a new OTP.");
      }
      if (entry.otp !== String(otp || "").trim()) {
        entry.attempts += 1;
        if (entry.attempts >= 5) {
          otps.delete(normalizedEmail);
          throw new Error("Too many invalid email OTP attempts. Request a new OTP.");
        }
        throw new Error("Invalid email OTP");
      }
      if (mode && entry.mode !== mode) {
        throw new Error("OTP was requested for a different auth flow");
      }
      otps.delete(normalizedEmail);
      return normalizedEmail;
    },
  };
}

function extractToken(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7);
  return null;
}

function mandatoryKycEnforcementEnabled(options = {}) {
  if (options.mandatoryKycEnforcement === true) return true;
  return ["1", "true", "yes", "on"].includes(String(process.env.EAZINVOICE_MANDATORY_KYC_ENFORCEMENT || "").trim().toLowerCase());
}

function isE2eAuthConfigured() {
  const env = String(process.env.EAZINVOICE_ENV || process.env.NODE_ENV || "development").trim().toLowerCase();
  return process.env.NODE_ENV === "test"
    && env !== "production"
    && String(process.env.EAZINVOICE_E2E_AUTH || "").trim().toLowerCase() === "true"
    && String(process.env.EAZINVOICE_E2E_AUTH_SECRET || "").trim().length >= 16;
}

function allowDevelopmentOtpResponse(options = {}) {
  if (options.exposeDevelopmentOtp === true) return true;
  if (options.exposeDevelopmentOtp === false) return false;
  const environment = String(process.env.EAZINVOICE_ENV || process.env.NODE_ENV || "development").trim().toLowerCase();
  return environment !== "production";
}

function isLocalRequest(req) {
  const address = String(req.socket?.remoteAddress || "").trim();
  return !address || address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

function assertE2eAuthRequest(req) {
  if (!isE2eAuthConfigured()) {
    throw new Error("E2E auth is disabled. Set NODE_ENV=test, EAZINVOICE_E2E_AUTH=true and a strong EAZINVOICE_E2E_AUTH_SECRET.");
  }
  if (!isLocalRequest(req)) throw new Error("E2E auth only accepts local requests.");
  const supplied = String(req.headers["x-eazinvoice-e2e-secret"] || "");
  const expected = String(process.env.EAZINVOICE_E2E_AUTH_SECRET || "");
  const suppliedBuffer = Buffer.from(supplied);
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) {
    throw new Error("Invalid E2E auth secret.");
  }
}

function e2eEmail(prefix = "owner") {
  return `${prefix}.${Date.now()}.${crypto.randomBytes(4).toString("hex")}@e2e.eazinvoice.local`;
}

const PAID_PLAN_CATALOG = Object.fromEntries(
  Object.entries(PLAN_CATALOG).filter(([plan]) => plan !== "free")
);

function annualPlanCharge(plan) {
  return Number(plan.annualAmount ?? (Number(plan.amount || 0) * 12));
}

function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  return {
    keyId,
    keySecret,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
    publicUrl: process.env.EAZINVOICE_PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3001",
    enabled: Boolean(keyId && keySecret),
  };
}

function maskSecret(value) {
  const text = String(value || "");
  if (!text) return "";
  if (text.length <= 8) return "configured";
  return `${text.slice(0, 8)}...${text.slice(-4)}`;
}

function getGatewayStatus() {
  const razorpay = getRazorpayConfig();
  const keyMode = razorpay.keyId.includes("_live_") ? "live" : razorpay.keyId.includes("_test_") ? "test" : "unknown";
  return {
    adminEmails: [...getAdminEmails()],
    razorpay: {
      provider: "razorpay",
      enabled: razorpay.enabled,
      mode: razorpay.enabled ? keyMode : "not_configured",
      keyIdMasked: maskSecret(razorpay.keyId),
      keySecretConfigured: Boolean(razorpay.keySecret),
      webhookSecretConfigured: Boolean(razorpay.webhookSecret),
      publicUrl: razorpay.publicUrl,
      webhookUrl: `${razorpay.publicUrl.replace(/\/$/, "")}/webhooks/razorpay`,
      supportedFlows: [
        "Paid plan checkout",
        "Invoice online collection",
        "Verified payment signature",
        "Webhook signature verification",
      ],
      requiredEnvironmentVariables: [
        "RAZORPAY_KEY_ID",
        "RAZORPAY_KEY_SECRET",
        "RAZORPAY_WEBHOOK_SECRET",
        "EAZINVOICE_PUBLIC_URL",
      ],
    },
  };
}

function verifyRazorpaySignature({ orderId, paymentId, signature, keySecret }) {
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(String(signature || ""));
  return expectedBuffer.length === actualBuffer.length && crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

function verifyRazorpayWebhook(rawBody, signature, webhookSecret) {
  if (!webhookSecret) return false;
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(String(signature || ""));
  return expectedBuffer.length === actualBuffer.length && crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

async function razorpayRequest(pathname, body, config = getRazorpayConfig(), method = "POST") {
  if (!config?.keyId || !config?.keySecret) {
    throw new Error("Razorpay credentials are not configured for this collection domain.");
  }
  const credentials = Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64");
  const response = await fetch(`https://api.razorpay.com/v1${pathname}`, {
    method,
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/json",
    },
    ...(method === "GET" ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error?.description || payload.error?.reason || "Razorpay request failed");
    // A non-2xx response does not prove that Razorpay did not create the
    // order. The caller must recover by deterministic receipt before retrying.
    error.providerOutcome = "unknown";
    error.providerStatus = response.status;
    throw error;
  }
  return payload;
}

async function listRazorpayOrdersByReceipt(receipt, config) {
  const encodedReceipt = encodeURIComponent(String(receipt || ""));
  const payload = await razorpayRequest(`/orders?receipt=${encodedReceipt}`, undefined, config, "GET");
  return Array.isArray(payload?.items) ? payload.items : Array.isArray(payload?.orders) ? payload.orders : [];
}

const STATIC_ROOTS = [
  { prefix: "/apps/web/", dir: path.join(ROOT, "apps", "web") },
  { prefix: "/apps/mobile/", dir: path.join(ROOT, "apps", "mobile") },
  { prefix: "/plugins/wordpress/", dir: path.join(ROOT, "plugins", "wordpress") },
  { prefix: "/apps/api/src/", dir: path.join(ROOT, "apps", "api", "src") },
];

function contentType(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (filePath.endsWith(".json") || filePath.endsWith(".webmanifest")) return "application/manifest+json; charset=utf-8";
  if (filePath.endsWith(".png")) return "image/png";
  if (filePath.endsWith(".ico")) return "image/x-icon";
  if (filePath.endsWith(".svg")) return "image/svg+xml";
  if (filePath.endsWith(".php")) return "text/plain; charset=utf-8";
  return "application/octet-stream";
}

async function tryServeStatic(urlPath, res) {
  const match = STATIC_ROOTS.find((root) => urlPath.startsWith(root.prefix));
  if (!match) return false;
  const relativePath = urlPath.slice(match.prefix.length);
  if (match.prefix === "/apps/api/src/" && relativePath !== "client.js") {
    res.writeHead(403, securityHeaders({ "Content-Type": "text/plain; charset=utf-8" }));
    res.end("Forbidden");
    return true;
  }
  const filePath = path.join(match.dir, relativePath || "index.html");
  try {
    const data = await fs.readFile(filePath);
    res.writeHead(200, {
      ...securityHeaders(),
      "Content-Type": contentType(filePath),
      ...(res.eazinvoiceCorsHeaders || {}),
      "Cache-Control": "no-store",
    });
    res.end(data);
    return true;
  } catch {
    return false;
  }
}

export function createServer(options = {}) {
  if (String(process.env.EAZINVOICE_E2E_AUTH || "").trim().toLowerCase() === "true" && !isE2eAuthConfigured()) {
    throw new Error("Refusing to enable E2E auth outside a local test environment.");
  }
  const persistenceAdapter = options.persistenceAdapter
    ?? (options.persist !== false && isCoreTableSyncEnabled(options) ? createCoreTableSyncPersistenceAdapter() : undefined);
  const store = options.store ?? createStore({}, {
    persist: options.persist !== false,
    persistenceAdapter,
  });
  const identityRepository = options.identityRepository
    ?? (options.tenantRuntimePool
      ? {
          async findUserById(userId) {
            return withPostgresClient((client) =>
              createPostgresIdentityRepository({
                query: client.query.bind(client),
              }).findUserById(userId)
            , { pool: options.tenantRuntimePool });
          },
          async listAuthorizedBusinesses(userId) {
            return withPostgresClient((client) =>
              createPostgresIdentityRepository({
                query: client.query.bind(client),
              }).listAuthorizedBusinesses(userId)
            , { pool: options.tenantRuntimePool });
          },
          async findCompanyById(businessId) {
            return withPostgresClient((client) =>
              createPostgresIdentityRepository({
                query: client.query.bind(client),
              }).findCompanyById(businessId)
            , { pool: options.tenantRuntimePool });
          },
          async resolveAuthorizedBusiness(userId, businessId) {
            return withPostgresClient((client) =>
              createPostgresIdentityRepository({
                query: client.query.bind(client),
              }).resolveAuthorizedBusiness(userId, businessId)
            , { pool: options.tenantRuntimePool });
          },
        }
      : null);
  const companyProvisioner = options.companyProvisioner
    ?? (options.tenantRuntimePool && process.env.EAZINVOICE_PROVISIONING_DATABASE_URL
      ? createPostgresCompanyProvisioner({
        connectionString: process.env.EAZINVOICE_PROVISIONING_DATABASE_URL,
        expectedDatabaseName: process.env.EAZINVOICE_PROVISIONING_DATABASE_NAME,
      })
      : null);
  const businessSettingsRepository = options.businessSettingsRepository
    ?? (options.tenantRuntimePool
      ? {
        getByBusinessId: (businessId, ownerUserId) => withPostgresClient((client) => createPostgresBusinessSettingsRepository({ query: client.query.bind(client) }).getByBusinessId(businessId, ownerUserId), { pool: options.tenantRuntimePool }),
        updateByBusinessId: (businessId, ownerUserId, patch) => withPostgresTransaction(async (client) => createPostgresBusinessSettingsRepository({ query: client.query.bind(client) }).updateByBusinessId(businessId, ownerUserId, patch), { pool: options.tenantRuntimePool, businessId, actorUserId: ownerUserId }),
      }
      : null);
  const subscriptionRepository = options.subscriptionRepository
    ?? (options.tenantRuntimePool
      ? createPostgresSubscriptionRepository({
        transaction: (callback) => withPostgresTransaction(callback, { pool: options.tenantRuntimePool, actorUserId: "verified-provider" }),
      })
      : null);
  const providerEventRepository = options.providerEventRepository
    ?? (options.tenantRuntimePool
      ? createPostgresProviderEventRepository({
        transaction: (callback) => withPostgresTransaction(callback, { pool: options.tenantRuntimePool, actorUserId: "verified-provider" }),
      })
      : null);
  const guardedStore = createLegacyFinancialStoreGuard(store, {
    enabled: options.acceptanceMode === "stage-1e-accounting" && options.legacyFinancialStoreGuard === true,
    onViolation: options.onLegacyFinancialStoreViolation,
  });
  const authoritativeKycStateRepository = options.authoritativeKycStateRepository
    || (options.tenantRuntimePool ? createKycPersistenceService({ pool: options.tenantRuntimePool }) : null);
  const kycDecisionAuthority = options.kycDecisionAuthority
    || (options.kycDecisionRepository ? createKycDecisionAuthority({ repository: options.kycDecisionRepository }) : null)
    || (options.kycDecisionPool && options.kycDecisionWriterRole
      ? createKycDecisionAuthority({
        repository: createPostgresKycDecisionRepository({ pool: options.kycDecisionPool, expectedRole: options.kycDecisionWriterRole }),
      })
      : null);
  const sessions = createSessionStore({ adapter: options.sessionAdapter ?? (process.env.EAZINVOICE_SESSION_DATABASE_URL ? createConfiguredSessionAdapter() : null) });
  const authorizationResolver = identityRepository && (options.sessionAdapter || process.env.EAZINVOICE_SESSION_DATABASE_URL)
    ? createAuthorizationResolver({
      verifySession: createServerSessionVerifier({ getSession: (token) => sessions.get(token) }),
      findUser: (userId) => identityRepository.findUserById(userId),
      findCompany: (businessId) => identityRepository.findCompanyById(businessId),
      findMembership: async ({ businessId, userId }) => identityRepository.resolveAuthorizedBusiness(userId, businessId),
      verifyTrustedPrincipal: async () => null,
    })
    : null;
  const restrictedAccountingPool = options.tenantRuntimePool || null;
  const accountingDataPlane = options.companyDataPlane || (authorizationResolver && restrictedAccountingPool
    ? createCompanyDataPlane({
      pool: restrictedAccountingPool,
      authorize: async ({ businessId, userId, permission }) => {
        const actor = await identityRepository.findUserById(userId);
        if (!actor || String(actor.account_status || actor.accountStatus || "").toLowerCase() !== "active") return null;
        const company = await identityRepository.findCompanyById(businessId);
        if (!company || String(company.status || "active").toLowerCase() !== "active") return null;
        if (String(company.ownerUserId || company.owner_user_id || "") === userId) {
          return { actorUserId: userId, businessId, authority: "company-owner", permission };
        }
        const membership = await identityRepository.resolveAuthorizedBusiness(userId, businessId);
        if (!membership || String(membership.status || "").toLowerCase() !== "active") return null;
        const expiresAt = membership.expiresAt || membership.expirationDate || membership.invitationExpiresAt;
        if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) return null;
        const permissions = new Set(Array.isArray(membership.permissions) ? membership.permissions : []);
        const role = String(membership.role || "").toLowerCase();
        if (role === "owner" || role === "admin" || role === "accountant") permissions.add("accounting:read");
        if (role === "owner" || role === "admin" || role === "accountant") permissions.add("accounting:write");
        if (!permissions.has(permission)) return null;
        return { actorUserId: userId, businessId, authority: "company-membership", permission, role };
      },
    })
    : null);
  const postgresAccountingMode = Boolean(options.tenantRuntimePool);
  const accountingPeriodReadAdapter = authorizationResolver && postgresAccountingMode
    ? createAccountingPeriodReadAdapter({
      authorizeCompany: ({ sessionToken, businessId, permission }) => authorizationResolver.authorizeCompany({ sessionToken, businessId, permission }),
      capabilityBroker: createPostgresCapabilityBroker({ pool: options.postgresBrokerPool }),
      transaction: (context, operation) => withPostgresTransaction(operation, {
        pool: options.tenantRuntimePool,
        businessId: context.businessId,
        actorUserId: context.actorUserId,
        capability: context.capability,
      }),
    })
    : null;
  // Candidate-only composition. It is deliberately inert and never exposed to routes.
  const versionedCapabilityRequester = options.enableVersionedCapabilityRequester === true
    ? createVersionedCapabilityRequester({
      authorizeCompany: authorizationResolver?.authorizeCompany,
      pool: options.postgresBrokerPool,
    })
    : null;
  const accountingPeriodWriteAdapters = options.enableAccountingPeriodWriteAdapters === true && versionedCapabilityRequester && postgresAccountingMode
    ? createAccountingPeriodWriteAdapters({
      authorizeCompany: ({ sessionToken, businessId, permission }) => authorizationResolver.authorizeCompany({ sessionToken, businessId, permission }),
      versionedCapabilityRequester,
      transaction: (context, operation) => withPostgresTransaction(operation, {
        pool: options.tenantRuntimePool,
        businessId: context.businessId,
        actorUserId: context.actorUserId,
        capability: context.capability,
      }),
    })
    : null;
  if (versionedCapabilityRequester && typeof options.onVersionedCapabilityRequesterConstructed === "function") {
    options.onVersionedCapabilityRequesterConstructed(versionedCapabilityRequester);
  }
  if (accountingPeriodWriteAdapters && typeof options.onAccountingPeriodWriteAdaptersConstructed === "function") {
    options.onAccountingPeriodWriteAdaptersConstructed(accountingPeriodWriteAdapters);
  }
  const candidateAccountingPeriodWritesEnabled = accountingPeriodWriteAdapters !== null;
  const candidateAccountingPeriodUpdate = async ({ token, body } = {}) => {
    if (!accountingPeriodWriteAdapters) throw new AuthorizationError("AUTHENTICATION_REQUIRED", "Restricted accounting-period writes are unavailable.");
    const requiredFields = ["businessId", "periodId", "startDate", "endDate", "financialYear", "notes"];
    if (requiredFields.some((field) => !Object.prototype.hasOwnProperty.call(body || {}, field))) throw new Error("Complete accounting-period update fields are required.");
    const forbiddenFields = ["id", "ownerUserId", "owner_user_id", "status", "actorUserId", "workspaceOwnerUserId", "role", "permission", "authorization", "elevated"];
    if (forbiddenFields.some((field) => Object.prototype.hasOwnProperty.call(body || {}, field))) throw new Error("Forbidden accounting-period update field.");
    const result = await accountingPeriodWriteAdapters.update({ sessionToken: token, ...body });
    return result?.rows?.[0] || result;
  };
  void versionedCapabilityRequester;
  void accountingPeriodWriteAdapters;
  const api = createApi({ store: guardedStore, identityRepository, companyProvisioner, businessSettingsRepository, subscriptionRepository, providerEventRepository, companyDataPlane: accountingDataPlane, accountingPeriodReadAdapter });
  const documentStorage = options.documentStorage ?? createDocumentStorage();
  const documentService = options.documentService ?? createDocumentService({ api, storage: documentStorage });
  const uploadsDir = documentStorage.rootDir || resolveUploadsDir();
  void documentService;
  const oauthStates = createOAuthStateStore();
  const emailOtps = createEmailOtpStore();
  const useSupabaseEmailOtp = options.useSupabaseEmailOtp ?? isSupabaseEmailOtpConfigured();
  const supabaseEmailOtpRequester = options.supabaseEmailOtpRequester ?? requestSupabaseEmailOtp;
  const supabaseEmailOtpVerifier = options.supabaseEmailOtpVerifier ?? verifySupabaseEmailOtp;
  const authEmailOtpSender = options.authEmailOtpSender ?? sendSmtpMail;
  const businessSmtpSender = options.businessSmtpSender ?? sendSmtpMail;
  const exposeDevelopmentOtp = allowDevelopmentOtpResponse(options);
  const rateBuckets = new Map();
  const corsAllowedOrigins = configuredCorsAllowedOrigins(options);

  function isRateLimited(req, url) {
    const sensitive = [
      "/auth/email-otp/request",
      "/auth/signup",
      "/auth/login",
      "/billing/razorpay/order",
      "/billing/razorpay/verify",
      "/wordpress/connection",
    ];
    if (!sensitive.includes(url.pathname)) return false;
    const windowMs = 60_000;
    const max = url.pathname === "/auth/email-otp/request" ? 20 : 120;
    const now = Date.now();
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "local").split(",")[0].trim();
    const key = `${ip}:${req.method}:${url.pathname}`;
    const bucket = (rateBuckets.get(key) || []).filter((timestamp) => now - timestamp < windowMs);
    bucket.push(now);
    rateBuckets.set(key, bucket);
    return bucket.length > max;
  }

  async function processProviderRecoveryEvent(eventId, options = {}) {
    const event = api.getProviderRecoveryEvent(eventId, { includeRaw: true });
    if (!event) return null;
    if (event.processingStatus === "completed") return { event, alreadyCompleted: true };
    let body;
    try {
      body = parseJsonBody(event.rawBody);
    } catch (error) {
      return { event: await api.updateProviderEvent(event.id, { processingStatus: "terminal_failure", errorCategory: "malformed", errorCode: "INVALID_JSON", lastError: error.message }) };
    }
    const payload = body.payload?.payment?.entity || body.payload?.payment_link?.entity || body.payload?.payment?.entity || body.payload || body;
    const orderId = String(payload.order_id || payload.razorpay_order_id || payload.notes?.gatewayOrderId || event.providerOrderId || "").trim();
    const paymentId = String(payload.razorpay_payment_id || payload.payment_id || payload.id || event.providerPaymentId || "").trim();
    let providerEvidence;
    try {
      providerEvidence = api.resolvePaymentRequestProviderEvidence({
        provider: event.provider,
        providerOrderId: orderId,
        receipt: payload.receipt || payload.notes?.receipt || "",
        paymentRequestId: payload.notes?.paymentRequestId || payload.paymentRequestId || "",
        invoiceId: payload.invoiceId || payload.notes?.invoiceId,
        businessId: payload.notes?.businessId || event.businessId,
        workspaceOwnerUserId: payload.notes?.workspaceOwnerUserId || event.workspaceOwnerUserId,
        amount: payload.amount,
        currency: payload.currency,
        notes: payload.notes,
      });
    } catch (error) {
      return { event: await api.updateProviderEvent(event.id, { processingStatus: "manual_review", errorCategory: "lineage", errorCode: "EVIDENCE_CONFLICT", lastError: error.message }) };
    }
    if (!providerEvidence) {
      return { event: await api.updateProviderEvent(event.id, { processingStatus: "manual_review", errorCategory: "lineage", errorCode: "PAYMENT_REQUEST_NOT_FOUND", lastError: "PaymentRequest provider evidence could not be resolved." }) };
    }
    const lineageCredentialVersionId = String(event.credentialVersionId || providerEvidence.providerIntent?.credentialVersionId || "").trim();
    const credentials = api.getBusinessRazorpayCredentialsForSystem(
      providerEvidence.business.id,
      providerEvidence.workspace.companyId || null,
      lineageCredentialVersionId || null,
    );
    const proofMatches = event.verificationProof
      && event.verificationProof.payloadHash === event.payloadHash
      && event.verificationProof.businessId === providerEvidence.business.id
      && (!lineageCredentialVersionId || event.verificationProof.credentialVersionId === lineageCredentialVersionId);
    if (credentials.credentialVersionStatus === "revoked" && !proofMatches) {
      return { event: await api.updateProviderEvent(event.id, { processingStatus: "manual_review", errorCategory: "security", errorCode: "CREDENTIAL_VERSION_REVOKED", lastError: "The credential version for this unverified provider evidence was revoked." }) };
    }
    if (!proofMatches && !verifyRazorpayWebhook(event.rawBody, event.signature, credentials.webhookSecret)) {
      return { event: await api.updateProviderEvent(event.id, { processingStatus: "terminal_failure", errorCategory: "security", errorCode: "INVALID_SIGNATURE", lastError: "Provider webhook signature verification failed." }) };
    }
    await api.markProviderEventVerified(event.id, {
      businessId: providerEvidence.business.id,
      workspaceOwnerUserId: providerEvidence.workspace.ownerUserId,
      merchantAccountId: credentials.merchantAccountId,
      companyId: providerEvidence.workspace.companyId || null,
      credentialVersionId: credentials.credentialVersionId || lineageCredentialVersionId,
    });
    if (wantsPostgresStorage(options)) {
      try {
        await api.recordProviderEventOutcome({
          provider: event.provider,
          providerEventId: event.providerEventId,
          providerOrderId: orderId,
          providerPaymentId: paymentId,
          eventType: event.eventType,
          businessId: providerEvidence.business.id,
          outcome: "PENDING_PROCESSING",
          reasonCode: "LEGACY_FINANCIAL_TRANSACTION_BOUNDARY",
          processingStatus: "pending_processing",
          metadata: { source: "invoice-payment-request-recovery", paymentRequestId: providerEvidence.paymentRequest.id },
        });
      } catch (error) {
        return { event: await api.updateProviderEvent(event.id, { processingStatus: "retryable_failure", errorCategory: "persistence", errorCode: "EVENT_EVIDENCE_UNAVAILABLE", lastError: error.message }) };
      }
    }
    const claim = await api.claimProviderEvent(event.id, {
      workerId: options.workerId || `server:${process.pid}`,
      leaseMs: options.leaseMs,
    });
    if (!claim?.claimed) return claim;
    const providerStatus = String(payload.status || payload.payment_status || "").trim().toLowerCase();
    const amountMinor = Number(payload.amount);
    if (!paymentId || !Number.isSafeInteger(amountMinor) || !payload.currency || providerStatus !== "captured") {
      return { event: await api.updateProviderEvent(event.id, { processingStatus: "terminal_failure", errorCategory: "evidence", errorCode: "NOT_CAPTURED", lastError: "Verified provider evidence is incomplete or not captured." }) };
    }
    try {
      await api.completeVerifiedProviderPaymentAtomic({
        verifiedPaymentEvidence: true,
        provider: providerEvidence.provider,
        providerPaymentId: paymentId,
        providerOrderId: providerEvidence.providerOrderId || orderId,
        paymentRequestId: providerEvidence.paymentRequest.id,
        invoiceId: providerEvidence.invoice.id,
        businessId: providerEvidence.business.id,
        workspaceOwnerUserId: providerEvidence.workspace.ownerUserId,
        customerId: providerEvidence.invoice.customerId,
        amountMinor,
        currency: payload.currency,
        status: providerStatus,
      });
    } catch (error) {
      return { event: await api.updateProviderEvent(event.id, { processingStatus: "retryable_failure", errorCategory: "financial_processing", errorCode: "PAY_ATOMIC_FAILED", lastError: error.message, nextRetryAt: new Date(Date.now() + 60000).toISOString() }) };
    }
    return { event: await api.updateProviderEvent(event.id, { processingStatus: "completed" }) };
  }

  function subscriptionEntitlementKey(subscription) {
    if (!subscription) return "";
    return [
      String(subscription.id || ""),
      String(subscription.userId || ""),
      String(subscription.plan || "free").toLowerCase(),
      String(subscription.status || "active").toLowerCase(),
      String(subscription.gatewayOrderId || ""),
      String(subscription.gatewayPaymentId || ""),
      String(subscription.expiresAt || subscription.renewsAt || ""),
    ].join("|");
  }

  async function syncUserSubscriptionEntitlements(userId, source = "subscription-write") {
    if (!userId || !shouldSyncSubscriptionEntitlements(options)) {
      return {
        synced: false,
      };
    }
    const authoritative = subscriptionRepository
      ? await listPostgresSubscriptionsForUser(userId)
      : { available: true, subscriptions: api.listSubscriptions().filter((entry) => entry.userId === userId) };
    if (!authoritative.available) throw new Error("Authoritative subscription records are unavailable.");
    const subscriptions = authoritative.subscriptions;
    if (subscriptionRepository) {
      return { synced: true, subscriptions: subscriptions.length, source: "postgres" };
    }
    await withPostgresClient(async (client) => {
      await client.query("BEGIN");
      try {
        await syncSubscriptions(client, subscriptions);
        await client.query(
          `insert into eazinvoice_audit_events (event_type, entity_type, entity_id, metadata)
           values ($1, $2, $3, $4::jsonb)`,
          [
            "subscription_entitlements_verified",
            "subscription",
            userId,
            JSON.stringify({
              userId,
              source,
              subscriptions: subscriptions.length,
            }),
          ],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    });
    const result = await listPostgresSubscriptionsForUser(userId);
    if (!result.available) {
      throw new Error("Subscription was saved but Postgres entitlements are unavailable.");
    }
    const expected = subscriptions.map(subscriptionEntitlementKey).sort();
    const actual = result.subscriptions.map(subscriptionEntitlementKey).sort();
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error("Subscription was saved but its Postgres entitlement mirror did not match.");
    }
    return {
      synced: true,
      subscriptions: subscriptions.length,
    };
  }

  async function sendSubscriptionLifecycleResult(res, subscription, source, statusCode = 200) {
    subscription = await subscription;
    const entitlementSync = await syncUserSubscriptionEntitlements(subscription.userId, source);
    sendJson(res, statusCode, { ...subscription, entitlementSync });
  }

  async function syncInvoicePaymentReportRows(recorded) {
    if (!recorded?.invoice || !recorded?.payment || !shouldSyncInvoicePaymentReports(options)) {
      return {
        synced: false,
      };
    }
    await syncInvoicePaymentToCoreTables(recorded.invoice, recorded.payment, {
      auditEvent: "invoice_payment_report_synced",
      source: "payment-recording",
    });
    return {
      synced: true,
    };
  }

  async function syncInvoiceReportRows(invoice, source = "invoice-write") {
    if (!invoice || !shouldSyncInvoicePaymentReports(options)) {
      return {
        synced: false,
      };
    }
    await syncInvoiceToCoreTable(invoice, {
      auditEvent: "invoice_report_synced",
      source,
    });
    return {
      synced: true,
    };
  }

  async function syncPurchaseOrderReportRows(purchaseOrder, source = "purchase-order-write") {
    if (!purchaseOrder || !shouldSyncPurchaseOrderReports(options)) {
      return {
        synced: false,
      };
    }
    await syncPurchaseOrderToCoreTable(purchaseOrder, {
      auditEvent: "purchase_order_report_synced",
      source,
    });
    return {
      synced: true,
    };
  }

  async function syncBusinessWorkspaceRows(source = "business-workspace-write") {
    if (options.persist === false || !options.tenantRuntimePool || !isCoreTableSyncEnabled(options)) {
      return {
        synced: false,
      };
    }
    await syncBusinessWorkspaceToCoreTables(api.exportDataSnapshot(), {
      auditEvent: "business_workspace_write_synced",
      source,
    });
    return {
      synced: true,
    };
  }

  async function recordBusinessAudit(user, input = {}, auditOptions = {}, source = "business-audit") {
    try {
      const event = await api.recordBusinessAuditEvent(user, input, auditOptions);
      await syncBusinessWorkspaceRows(source);
      return event;
    } catch (error) {
      console.warn("Business audit event skipped:", error.message);
      return null;
    }
  }

  async function sendArchivedBusinessDocumentPdf(res, user, record, kind) {
    const businessId = String(record?.businessId || "").trim();
    const archived = findArchivedBusinessDocument(api, {
      businessId,
      kind,
      relatedEntityId: record?.id || "",
    });
    if (!archived) {
      sendJson(res, 404, { error: "Authoritative PDF archive not found. Finalize/issue and retry archival." });
      return;
    }

    try {
      const opened = await documentService.openDocumentForBusiness(archived.id, {
        user,
        businessId,
      });
      const fileName = safePdfDownloadName(archived.originalFilename || resolveBusinessDocumentFileName(kind, record));
      res.writeHead(200, {
        ...securityHeaders({
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="${fileName}"`,
          "Cache-Control": "no-store",
        }),
        ...(res.eazinvoiceCorsHeaders || {}),
        "X-Content-Type-Options": "nosniff",
      });
      res.end(opened.bytes);
      return;
    } catch (error) {
      const statusCode = Number(error?.statusCode || 410);
      if (statusCode === 409) {
        sendJson(res, 410, { error: "Authoritative PDF failed integrity verification and is unavailable. Retry archival." });
        return;
      }
      if (statusCode === 410) {
        sendJson(res, 410, { error: "Authoritative PDF is no longer available. Retry archival." });
        return;
      }
      if (statusCode === 401) {
        sendJson(res, 401, { error: "Authentication required" });
        return;
      }
      if (statusCode === 403) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      sendJson(res, 404, { error: "Authoritative PDF archive not found." });
    }
  }
  async function sendDocumentEmail(req, user, previewPlan, type, id, body = {}) {
    const workspace = api.resolveRecordsWorkspaceAccess(user, {
      previewPlan,
      workspaceOwnerUserId: body.workspaceOwnerUserId || null,
    }, "writeRecords");
    const documentOptions = {
      previewPlan,
      workspaceOwnerUserId: workspace.ownerUserId,
    };
    const document = type === "invoice"
      ? api.getInvoice(id, user, documentOptions)
      : api.getPurchaseOrder(id, user, documentOptions);
    if (!document) {
      const error = new Error("Not found");
      error.statusCode = 404;
      throw error;
    }
    const owner = document.ownerUserId ? api.getUserById(document.ownerUserId) : workspace.owner;
    api.requireFeature(owner || workspace.owner, "documentEmailShare", { previewPlan });
    const recipient = resolveDocumentRecipient(api, user, document, type, body, documentOptions);
    if (!isValidEmailAddress(recipient.email)) {
      throw new Error(type === "invoice"
        ? "Add a valid customer email before emailing this invoice."
        : "Add a valid vendor email before emailing this PO/WO.");
    }
    const delivery = resolveDocumentEmailSettings(api, user, {
      ...body,
      workspaceOwnerUserId: workspace.ownerUserId,
      companyId: document.companyId || body.companyId || null,
    }, {
      previewPlan,
      workspaceOwnerUserId: workspace.ownerUserId,
      companyId: document.companyId || body.companyId || null,
    });
    if (!businessSmtpReady(delivery.settings)) {
      throw new Error("Document email delivery is available on paid plans, but SMTP is not configured. Add EazInvoice app SMTP settings or Business SMTP settings first.");
    }
    const message = buildDocumentEmailMessage(req, document, type, recipient, body);
    try {
      await businessSmtpSender(delivery.settings, message);
      await recordBusinessAudit(user, {
        ownerUserId: document.ownerUserId || workspace.ownerUserId,
        companyId: document.companyId || null,
        category: "smtp",
        action: type === "invoice" ? "smtp.invoice_email_sent" : "smtp.purchase_order_email_sent",
        outcome: "success",
        targetType: type,
        targetId: document.id,
        targetLabel: documentNumber(document, type),
        message: `${displayDocumentType(document, type)} emailed to ${recipient.email}.`,
        metadata: {
          recipient: recipient.email,
          recipientSource: recipient.source,
          smtpSource: delivery.source,
        },
      }, { previewPlan }, "document-email-audit");
      return {
        status: "sent",
        recipient: recipient.email,
        smtpSource: delivery.source,
        documentType: displayDocumentType(document, type),
        documentNumber: documentNumber(document, type),
      };
    } catch (error) {
      await recordBusinessAudit(user, {
        ownerUserId: document.ownerUserId || workspace.ownerUserId,
        companyId: document.companyId || null,
        category: "smtp",
        action: type === "invoice" ? "smtp.invoice_email_failed" : "smtp.purchase_order_email_failed",
        outcome: "failed",
        targetType: type,
        targetId: document.id,
        targetLabel: documentNumber(document, type),
        message: publicSmtpErrorMessage(error, "email this document"),
        metadata: {
          recipient: recipient.email,
          recipientSource: recipient.source,
          smtpSource: delivery.source,
        },
      }, { previewPlan }, "document-email-audit");
      throw new Error(publicSmtpErrorMessage(error, "email this document"));
    }
  }

  async function runBusinessNotificationAutomation(runOptions = {}) {
    const today = dateOnly(runOptions.targetDate || new Date());
    const approvalAgeDays = Math.max(0, Number(runOptions.approvalAgeDays ?? process.env.BUSINESS_NOTIFICATION_APPROVAL_AGE_DAYS ?? 2));
    const maxPerWorkspace = Math.max(1, Number(runOptions.maxPerWorkspace || process.env.BUSINESS_NOTIFICATION_MAX_PER_WORKSPACE || 8));
    const force = Boolean(runOptions.force);
    const previewPlan = runOptions.previewPlan || "";
    const users = api.listUsers().filter((entry) => String(entry.accountStatus || "active").toLowerCase() !== "restricted");
    const result = {
      targetDate: today,
      checkedUsers: users.length,
      eligibleWorkspaces: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      notConfigured: 0,
      notices: [],
    };

    for (const owner of users) {
      const plan = api.getFreePlanSummary(owner, { previewPlan }).plan;
      if (plan !== "business") {
        result.skipped += 1;
        continue;
      }
      result.eligibleWorkspaces += 1;
      const settings = api.getBusinessSettings(owner, { previewPlan });
      const emailSettings = api.getBusinessEmailDeliverySettings(owner, { previewPlan });
      const compliance = api.getBusinessComplianceDashboard(owner, { previewPlan });
      const approvals = api.listApprovalRequests(owner, { previewPlan });
      const auditEvents = api.listBusinessAuditEvents(owner, { previewPlan, limit: 200 });
      const teamMembers = api.listTeamMembers(owner, { previewPlan });
      const paymentSettings = settings.paymentSettings || {};
      let workspaceNoticeCount = 0;

      const sendScheduledNotice = async ({
        deliveryAction,
        targetType,
        targetId,
        targetLabel,
        recipient,
        actionPhrase,
        messageBuilder,
        successMessage,
      }) => {
        if (!force && hasBusinessNotificationRunToday(auditEvents, deliveryAction, targetId, today)) {
          result.skipped += 1;
          return null;
        }
        if (workspaceNoticeCount >= maxPerWorkspace) {
          result.skipped += 1;
          return null;
        }
        workspaceNoticeCount += 1;
        const notice = await sendBusinessOperationalEmail(api, owner, {}, { previewPlan }, businessSmtpSender, {
          recipient,
          deliveryAction,
          targetType,
          targetId,
          targetLabel,
          actionPhrase,
          messageBuilder,
          successMessage,
          auditRecorder: recordBusinessAudit,
        });
        if (notice.deliveryStatus === "sent") result.sent += 1;
        else if (notice.deliveryStatus === "not_configured") result.notConfigured += 1;
        else result.failed += 1;
        result.notices.push({
          ownerUserId: owner.id,
          ownerEmail: owner.email,
          deliveryAction,
          targetType,
          targetId,
          status: notice.deliveryStatus,
          recipient: notice.deliveryRecipient,
          message: notice.deliveryMessage,
        });
        return notice;
      };

      const reminderDigest = compliance?.complianceEngine?.reminders || {};
      const complianceTasks = [
        ...(reminderDigest.overdue || []),
        ...(reminderDigest.dueThisMonth || []),
        ...(reminderDigest.upcoming || []),
      ].filter((task, index, array) => array.findIndex((entry) => entry.id === task.id) === index);
      for (const task of complianceTasks.slice(0, 3)) {
        await sendScheduledNotice({
          deliveryAction: "scheduled_compliance_reminder",
          targetType: "compliance_task",
          targetId: task.id,
          targetLabel: task.complianceName || task.id,
          recipient: emailSettings.replyToEmail || emailSettings.fromEmail || owner.email,
          actionPhrase: "send scheduled compliance reminder",
          messageBuilder: (deliverySettings, recipient) => buildComplianceReminderMessage(deliverySettings, task, recipient),
          successMessage: `Scheduled compliance reminder sent for ${task.complianceName || task.id}.`,
        });
      }

      const pendingApprovals = approvals
        .filter((approval) => String(approval.status || "pending").toLowerCase() === "pending")
        .map((approval) => ({
          ...approval,
          ageDays: daysBetween(approval.createdAt || today, today),
        }))
        .filter((approval) => approval.ageDays >= approvalAgeDays);
      for (const approval of pendingApprovals.slice(0, 3)) {
        await sendScheduledNotice({
          deliveryAction: "scheduled_approval_aging",
          targetType: "approval_request",
          targetId: approval.id,
          targetLabel: approval.documentNumber || approval.id,
          recipient: emailSettings.replyToEmail || emailSettings.fromEmail || owner.email,
          actionPhrase: "send approval aging reminder",
          messageBuilder: (deliverySettings) => buildApprovalAgingMessage(deliverySettings, approval, approval.ageDays),
          successMessage: `Approval aging reminder sent for ${approval.documentNumber || approval.id}.`,
        });
      }

      const teamFollowUps = teamMembers.filter((member) => (
        ["queued", "failed", "not_configured"].includes(String(member.inviteDeliveryStatus || "").toLowerCase())
        && String(member.status || "active").toLowerCase() !== "removed"
      ));
      for (const member of teamFollowUps.slice(0, 2)) {
        await sendScheduledNotice({
          deliveryAction: "scheduled_team_access_notice",
          targetType: "team_member",
          targetId: member.id,
          targetLabel: member.email,
          recipient: member.email,
          actionPhrase: "send scheduled team access notice",
          messageBuilder: (deliverySettings) => buildTeamInviteMessage(deliverySettings, member, owner),
          successMessage: `Scheduled team access notice sent to ${member.email}.`,
        });
      }

      const gatewayReady = Boolean(
        paymentSettings.keyId
        && paymentSettings.keySecretConfigured
        && paymentSettings.webhookSecretConfigured
        && paymentSettings.paymentLinkEnabled
      );
      if (!gatewayReady && paymentSettings.paymentLinkEnabled) {
        await sendScheduledNotice({
          deliveryAction: "scheduled_gateway_attention",
          targetType: "payment_gateway",
          targetId: settings.id || owner.id,
          targetLabel: "Razorpay gateway",
          recipient: emailSettings.replyToEmail || emailSettings.fromEmail || owner.email,
          actionPhrase: "send scheduled gateway attention notice",
          messageBuilder: (deliverySettings) => buildGatewayAttentionMessage(deliverySettings, owner, "Payment links are enabled, but Razorpay gateway settings are incomplete."),
          successMessage: "Scheduled gateway attention notice sent.",
        });
      }

      const shouldSendDigest = Boolean(runOptions.includeDigest || process.env.BUSINESS_NOTIFICATION_DIGEST_ENABLED === "true");
      if (shouldSendDigest) {
        await sendScheduledNotice({
          deliveryAction: "scheduled_business_digest",
          targetType: "business_workspace",
          targetId: settings.id || owner.id,
          targetLabel: "Business workspace digest",
          recipient: emailSettings.replyToEmail || emailSettings.fromEmail || owner.email,
          actionPhrase: "send Business workspace digest",
          messageBuilder: (deliverySettings) => buildBusinessDigestMessage(deliverySettings, {
            today,
            complianceOverdue: reminderDigest.counts?.overdue || 0,
            complianceUpcoming: reminderDigest.counts?.upcoming || 0,
            pendingApprovals: approvals.filter((approval) => String(approval.status || "pending").toLowerCase() === "pending").length,
            gatewayStatus: gatewayReady ? "ready" : "needs attention",
            teamFollowUps: teamFollowUps.length,
          }),
          successMessage: "Business workspace digest sent.",
        });
      }
    }

    const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-notification-automation");
    return { ...result, businessWorkspaceSync };
  }

  async function activateVerifiedRazorpayOrder(orderMeta, paymentId, orderId, providerEvent = null) {
    if (!orderMeta) return null;
    const now = new Date().toISOString();
    await api.updateBillingOrder(orderId, {
      status: "verified",
      gatewayPaymentId: paymentId,
      verifiedAt: now,
    });

    if (orderMeta.kind === "subscription") {
      const subscriptionUser = api.getUserById(orderMeta.userId);
      const eligibility = await evaluatePaidSubscriptionKycEligibility(api, subscriptionUser, {
        companyId: orderMeta.companyId || "",
        requireSpecificCompany: Boolean(orderMeta.companyId),
        authoritativeKycStateRepository,
      });
      if (!eligibility.ok) {
        return {
          ok: false,
          type: "subscription",
          error: eligibility.error,
          code: eligibility.code || "KYC_REQUIRED",
          statusCode: eligibility.statusCode || 409,
        };
      }

      const existing = await api.findSubscriptionByGatewayReference({
        gatewayOrderId: orderId,
        gatewayPaymentId: paymentId,
      });
      if (existing) {
        const entitlementSync = await syncUserSubscriptionEntitlements(existing.userId, "razorpay-duplicate-verification");
        return { ok: true, type: "subscription", subscription: existing, duplicate: true, entitlementSync };
      }
      const activationInput = {
        subscriberType: "individual",
        subscriberName: subscriptionUser?.name || subscriptionUser?.email || "Subscriber",
        companyId: orderMeta.companyId || eligibility.companyId || null,
        userId: orderMeta.userId,
        amount: orderMeta.amount,
        monthlyAmount: orderMeta.monthlyAmount,
        annualAmount: orderMeta.annualAmount ?? orderMeta.amount,
        currency: orderMeta.currency,
        plan: orderMeta.plan,
        billingCycle: orderMeta.billingCycle,
        status: "active",
        adminUserId: subscriptionUser && isConfiguredAdminUser(subscriptionUser) ? subscriptionUser.id : null,
        gateway: "razorpay",
        gatewayPaymentId: paymentId,
        gatewayOrderId: orderId,
        provider: "razorpay",
        verifiedPayment: true,
      };
      const activation = providerEvent
        ? await api.createVerifiedSubscriptionWithProviderEvent(activationInput, providerEvent)
        : { subscription: await api.createVerifiedSubscription(activationInput), duplicate: false };
      if (activation.duplicate) return { ok: true, type: "subscription", subscription: activation.subscription, duplicate: true };
      const subscription = activation.subscription;
      const entitlementSync = await syncUserSubscriptionEntitlements(subscription.userId, "razorpay-activation");
      await recordBusinessAudit(subscriptionUser, {
        ownerUserId: subscription.userId,
        companyId: subscription.companyId || null,
        category: "gateway",
        action: "gateway.subscription_activated",
        outcome: "success",
        targetType: "subscription",
        targetId: subscription.id,
        targetLabel: subscription.plan,
        message: `${subscription.plan} subscription activated from Razorpay payment.`,
        metadata: {
          amount: subscription.amount,
          currency: subscription.currency,
          billingCycle: subscription.billingCycle,
          gatewayOrderId: orderId,
          gatewayPaymentId: paymentId,
        },
      }, { previewPlan: subscription.plan }, "business-razorpay-subscription-audit");
      await api.updateBillingOrder(orderId, { status: "consumed", consumedAt: new Date().toISOString() });
      return { ok: true, type: "subscription", subscription, entitlementSync };
    }

    if (orderMeta.kind === "invoice") {
      const invoice = api.getInvoice(orderMeta.invoiceId);
      const alreadyCaptured = api.listPayments()
        .find((payment) => payment.gatewayOrderId === orderId || payment.gatewayPaymentId === paymentId);
      if (alreadyCaptured && invoice) {
        const reportSync = await syncInvoicePaymentReportRows({ invoice, payment: alreadyCaptured });
        return { ok: true, type: "invoice", invoice, payment: alreadyCaptured, duplicate: true, reportSync };
      }
      const recorded = await api.recordInvoicePayment(orderMeta.invoiceId, {
        amount: orderMeta.amount,
        currency: orderMeta.currency,
        mode: "payment_gateway",
        reference: paymentId,
        notes: "Verified Razorpay checkout payment",
        status: "captured",
        gateway: "razorpay",
        gatewayPaymentId: paymentId,
        gatewayOrderId: orderId,
      });
      if (!recorded) return null;
      const invoiceOwner = recorded.invoice?.ownerUserId ? api.getUserById(recorded.invoice.ownerUserId) : null;
      await recordBusinessAudit(invoiceOwner, {
        ownerUserId: recorded.invoice?.ownerUserId || orderMeta.userId || null,
        companyId: recorded.invoice?.companyId || null,
        category: "gateway",
        action: "gateway.invoice_payment_captured",
        outcome: "success",
        targetType: "invoice",
        targetId: recorded.invoice?.id || orderMeta.invoiceId,
        targetLabel: recorded.invoice?.invoiceNumber || orderMeta.invoiceId,
        message: `Razorpay payment captured for invoice ${recorded.invoice?.invoiceNumber || orderMeta.invoiceId}.`,
        metadata: {
          amount: recorded.payment?.amount,
          currency: recorded.payment?.currency,
          gatewayOrderId: orderId,
          gatewayPaymentId: paymentId,
        },
      }, { previewPlan: "business" }, "business-razorpay-invoice-payment-audit");
      const reportSync = await syncInvoicePaymentReportRows(recorded);
      await api.updateBillingOrder(orderId, { status: "consumed", consumedAt: new Date().toISOString() });
      return { ok: true, type: "invoice", ...recorded, reportSync };
    }

    return null;
  }

  async function createE2eSession(body = {}, req = null) {
    assertE2eAuthRequest(req);
    const ownerEmail = String(body.email || e2eEmail("owner")).trim().toLowerCase();
    const betaOwnerEmail = String(body.betaOwnerEmail || e2eEmail("beta-owner")).trim().toLowerCase();
    const passwordHash = hashPassword(String(body.password || "EazInvoice-E2E-Only-Password-2026"));
    const fixture = await store.createE2eFixture({
      owner: {
        name: String(body.name || "P2C Alpha Books"),
        email: ownerEmail,
        phone: "+919999999991",
        mobileVerified: true,
        emailVerified: true,
        passwordHash,
        subscriberType: "company",
        registrant: {
          name: "P2C E2E Owner",
          designation: "Owner",
          email: ownerEmail,
          phone: "+919999999991",
        },
        role: "user",
      },
      betaOwner: {
        name: String(body.betaBusinessName || "P2C Beta Books"),
        email: betaOwnerEmail,
        phone: "+919999999992",
        mobileVerified: true,
        emailVerified: true,
        passwordHash,
        subscriberType: "company",
        registrant: {
          name: "P2C E2E Beta Owner",
          designation: "Owner",
          email: betaOwnerEmail,
          phone: "+919999999992",
        },
        role: "user",
      },
      ownerSubscription: {
        plan: "business", amount: 9999, monthlyAmount: 999, annualAmount: 9999,
        currency: "INR", billingCycle: "yearly", status: "active",
      },
      betaSubscription: {
        plan: "business", amount: 9999, monthlyAmount: 999, annualAmount: 9999,
        currency: "INR", billingCycle: "yearly", status: "active",
      },
    },
    { testOnly: true, trustedCaller: "guarded-e2e-session", allowPartialExistingUsers: true },
    );
    if (String(process.env.EAZINVOICE_E2E_PG_BOOTSTRAP || "").trim().toLowerCase() !== "true") {
      throw new Error("Disposable PostgreSQL fixture bootstrap is not enabled.");
    }
    const adminEmail = String(body.adminEmail || "").trim().toLowerCase();
    if (!adminEmail) throw new Error("Disposable global administrator email is required.");
    let adminUser = api.getUserByEmail(adminEmail);
    if (adminUser && adminUser.role !== "admin") throw new Error("Disposable administrator identity is not global-admin authorized.");
    if (!adminUser) {
      adminUser = api.createUser({
        name: "Disposable EazInvoice Administrator",
        email: adminEmail,
        phone: "+919999999993",
        mobileVerified: true,
        emailVerified: true,
        passwordHash,
        subscriberType: "individual",
        role: "admin",
      });
    }
    const expectedDatabaseMarker = String(process.env.EAZINVOICE_E2E_PG_MARKER || "");
    const bootstrapDatabaseUrl = String(process.env.EAZINVOICE_E2E_BOOTSTRAP_DATABASE_URL || "").trim();
    if (!bootstrapDatabaseUrl) throw new Error("Disposable PostgreSQL fixture bootstrap requires EAZINVOICE_E2E_BOOTSTRAP_DATABASE_URL.");
    await withPostgresConnection(bootstrapDatabaseUrl, async (client) => {
      await verifyDisposableDatabaseMarker((text) => client.query(text), expectedDatabaseMarker);
      await client.query("BEGIN");
      try {
        for (const user of [fixture.owner, fixture.betaOwner, adminUser]) {
          await client.query(
            `insert into eazinvoice_users
              (id, email, canonical_email, name, phone, subscriber_type, account_status,
               email_verified, mobile_verified, is_admin, record, created_at, updated_at)
             values ($1, $2, lower($2), $3, $4, $5, $6, $7, $8, $9, $10::jsonb,
                     coalesce($11::timestamptz, now()), now())
             on conflict (id) do update set
               email = excluded.email, canonical_email = excluded.canonical_email,
               name = excluded.name, phone = excluded.phone,
               subscriber_type = excluded.subscriber_type,
               account_status = excluded.account_status,
               email_verified = excluded.email_verified,
               mobile_verified = excluded.mobile_verified,
               is_admin = excluded.is_admin,
               record = excluded.record, updated_at = now()`,
            [
              String(user.id), String(user.email || ""), String(user.name || ""),
              String(user.phone || ""), String(user.subscriberType || "free"),
              String(user.accountStatus || "active"), Boolean(user.emailVerified),
              Boolean(user.mobileVerified), user.role === "admin" || user.isAdmin === true,
              JSON.stringify(user), user.createdAt || null,
            ],
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    });
    const { owner, betaOwner, alphaBusiness, betaBusiness } = fixture;
    const token = await sessions.create(owner);
    const betaToken = await sessions.create(betaOwner);
    const adminToken = await sessions.create(adminUser);
    return {
      token,
      betaToken,
      adminToken,
      adminUser,
      user: owner,
      workspaces: api.listBusinessWorkspaces(owner),
      fixtures: {
        alpha: { ownerUserId: owner.id, businessId: alphaBusiness?.id || null, label: alphaBusiness?.name || owner.name },
        beta: { ownerUserId: betaOwner.id, businessId: betaBusiness?.id || null, label: betaBusiness?.name || betaOwner.name },
      },
      e2e: {
        auth: "local-test-only",
        persistence: process.env.EAZINVOICE_STORAGE || (process.env.DATABASE_URL ? "postgres-configured" : "isolated-json"),
      },
    };
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      res.eazinvoiceCorsHeaders = corsHeadersForRequest(req, corsAllowedOrigins);

    if ((url.pathname === "/" || url.pathname === "/index.html") && (req.method === "GET" || req.method === "HEAD")) {
      res.writeHead(302, {
        ...securityHeaders(),
        Location: "/apps/web/index.html",
        "Cache-Control": "no-store",
      });
      res.end();
      return;
    }

    if (url.pathname === "/profile/requirements" && req.method === "GET") {
      const requirementToken = extractToken(req);
      const requirementSessionUser = requirementToken ? await sessions.get(requirementToken) : null;
      const requirementUser = requirementSessionUser ? api.getUserById(requirementSessionUser.id) || requirementSessionUser : null;
      if (!requirementUser) {
        sendJson(res, 401, { error: "Unauthorized" });
        return;
      }
      const requirementPreviewPlan = getAdminPlanPreview(req, requirementUser);
      if (requirementUser.accountStatus === "restricted" && !isConfiguredAdminUser(requirementUser)) {
        sendJson(res, 403, {
          error: "Account restricted by admin",
          restrictedReason: requirementUser.restrictedReason || "Suspicious activity review",
        });
        return;
      }

      const companies = api.listCompanies(requirementUser);
      const requestedBusinessId = String(url.searchParams.get("businessId") || "").trim();
      const business = companies.find((company) => company.id === requestedBusinessId || company.businessId === requestedBusinessId)
        || companies[0]
        || {};
      const planSummary = await resolvePlanSummary(api, requirementUser, requirementPreviewPlan, options);
      const subscription = currentUserPlan(api, requirementUser);
      const documentType = String(url.searchParams.get("documentType") || "").trim();
      const featureRequiresPaidPlan = url.searchParams.get("paid") === "true";
      const featureRequiresKyc = url.searchParams.get("kyc") === "true";
      sendJson(res, 200, {
        businessId: business.id || business.businessId || null,
        core: resolveProfileRequirements({ user: requirementUser, business, purpose: REQUIREMENT_PURPOSES.CORE_PROFILE }),
        document: documentType
          ? resolveProfileRequirements({ business, purpose: REQUIREMENT_PURPOSES.DOCUMENT, documentType })
          : null,
        kyc: resolveProfileRequirements({ business, purpose: REQUIREMENT_PURPOSES.KYC_PAID_FEATURE }),
        subscription: {
          plan: String(subscription.plan || planSummary.plan || "free").toLowerCase(),
          status: String(subscription.status || "inactive").toLowerCase(),
        },
        featureEligibility: resolveFeatureEligibility({
          user: requirementUser,
          business,
          plan: subscription.plan || planSummary.plan || "free",
          subscriptionStatus: subscription.status || "inactive",
          featureRequiresPaidPlan,
          featureRequiresKyc,
          documentType,
        }),
      });
      return;
    }

    if (url.pathname === "/account/activation" && req.method === "GET") {
      const activationToken = extractToken(req);
      const requestedBusinessId = String(url.searchParams.get("businessId") || "").trim();
      if (!authorizationResolver || !requestedBusinessId || !activationToken) {
        sendJson(res, !activationToken ? 401 : 400, { error: !activationToken ? "Unauthorized" : "An explicit businessId is required." });
        return;
      }
      let authorization;
      try {
        authorization = await authorizationResolver.authorizeCompany({ sessionToken: activationToken, businessId: requestedBusinessId, permission: PERMISSIONS.READ });
      } catch (error) {
        if (error instanceof AuthorizationError && ["AUTHENTICATION_REQUIRED", "ACCOUNT_NOT_ACTIVE"].includes(error.code)) {
          sendJson(res, 401, { error: "Unauthorized" });
          return;
        }
        if (error instanceof AuthorizationError && ["COMPANY_NOT_FOUND", "COMPANY_INACTIVE", "MEMBERSHIP_NOT_AUTHORIZED", "PERMISSION_DENIED"].includes(error.code)) {
          sendJson(res, 403, { error: "Company access denied" });
          return;
        }
        throw error;
      }
      const activation = resolveAccountActivationRequirements({
        user: authorization.user,
        companies: [authorization.company],
      });
      sendJson(res, 200, {
        enforcementEnabled: mandatoryKycEnforcementEnabled(options),
        activation,
      });
      return;
    }

    if (url.pathname === "/favicon.ico" && (req.method === "GET" || req.method === "HEAD")) {
      const favicon = await fs.readFile(path.join(ROOT, "apps", "web", "assets", "favicon-32.png"));
      res.writeHead(200, {
        ...securityHeaders(),
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
      });
      res.end(req.method === "HEAD" ? undefined : favicon);
      return;
    }

    if (await tryServeStatic(url.pathname, res)) return;

    if (isRateLimited(req, url)) {
      sendJson(res, 429, { error: "Too many requests. Please wait a moment and try again." });
      return;
    }

    if (req.method === "OPTIONS") {
      sendJson(res, 204, {});
      return;
    }

    if (url.pathname === "/health" && req.method === "GET") {
      sendJson(res, 200, api.healthCheck());
      return;
    }

    if (url.pathname === "/readyz" && req.method === "GET") {
      const readiness = await api.readinessCheck();
      sendJson(res, readiness.ok ? 200 : 503, readiness);
      return;
    }

    if (url.pathname === "/webhooks/razorpay" && req.method === "POST") {
      try {
        const rawBody = await readRawBody(req);
        const body = parseJsonBody(rawBody);
        const event = String(body.event || body.type || "payment.captured");
        if (!event.includes("payment") && !event.includes("payment_link")) {
          sendJson(res, 202, { ok: true, ignored: true });
          return;
        }
        const payload = body.payload?.payment?.entity || body.payload?.payment_link?.entity || body.payload || body;
        const orderId = payload.order_id || payload.razorpay_order_id || payload.notes?.gatewayOrderId || "";
        const paymentId = payload.razorpay_payment_id || payload.payment_id || payload.id || "";
        const providerEventId = req.headers["x-razorpay-event-id"] || body.id || body.event_id || "";
        const paymentRequestHint = payload.notes?.paymentRequestId || payload.paymentRequestId || "";
        let recoveryEvent = paymentRequestHint ? await api.ingestProviderEvent({
          provider: "razorpay",
          providerEventId,
          eventType: event,
          providerPaymentId: paymentId,
          providerOrderId: orderId,
          businessId: payload.notes?.businessId || "",
          workspaceOwnerUserId: payload.notes?.workspaceOwnerUserId || "",
          // Do not stamp the current credential version here. The persisted
          // PaymentRequest provider intent is the historical lineage authority;
          // processProviderRecoveryEvent resolves it before verification.
          credentialVersionId: "",
          rawBody,
          signature: req.headers["x-razorpay-signature"],
        }) : null;
        const orderMeta = orderId ? api.getBillingOrderByGatewayOrderId(orderId) : null;
        const providerEvidence = api.resolvePaymentRequestProviderEvidence({
          provider: "razorpay",
          providerOrderId: orderId,
          receipt: payload.receipt || payload.notes?.receipt || "",
          paymentRequestId: payload.notes?.paymentRequestId || payload.paymentRequestId || "",
          invoiceId: payload.invoiceId || payload.notes?.invoiceId,
          businessId: payload.notes?.businessId,
          workspaceOwnerUserId: payload.notes?.workspaceOwnerUserId,
          amount: payload.amount,
          currency: payload.currency,
          notes: payload.notes,
        });
        if (!recoveryEvent && providerEvidence) {
          const evidenceCredentials = api.getBusinessRazorpayCredentialsForSystem(providerEvidence.business.id, providerEvidence.workspace.companyId || null);
          recoveryEvent = await api.ingestProviderEvent({
            provider: "razorpay",
            providerEventId,
            eventType: event,
            providerPaymentId: paymentId,
            providerOrderId: orderId,
            businessId: providerEvidence.business.id,
            workspaceOwnerUserId: providerEvidence.workspace.ownerUserId,
            credentialVersionId: evidenceCredentials?.credentialVersionId || "",
            rawBody,
            signature: req.headers["x-razorpay-signature"],
          });
        }
        if (recoveryEvent) {
          const processed = await processProviderRecoveryEvent(recoveryEvent.event.id);
          const status = processed?.event?.processingStatus || "received";
          if (status === "completed") {
            sendJson(res, 200, { ok: true, completed: true, recovered: true, idempotentReplay: Boolean(recoveryEvent.idempotentReplay) });
          } else if (processed?.event?.errorCode === "INVALID_SIGNATURE") {
            sendJson(res, 401, { error: "Invalid Razorpay webhook signature" });
          } else if (["terminal_failure", "manual_review", "retryable_failure", "processing", "verified_pending"].includes(status)) {
            sendJson(res, 202, { ok: true, accepted: true, recoveryStatus: status, recoveryEventId: recoveryEvent.event.id });
          } else {
            sendJson(res, 202, { ok: true, accepted: true, recoveryEventId: recoveryEvent.event.id });
          }
          return;
        }
        let config = getRazorpayConfig();
        if (providerEvidence) {
          config = api.getBusinessRazorpayCredentialsForSystem(
            providerEvidence.business.id,
            providerEvidence.workspace.companyId || null,
          );
        } else if (orderMeta?.kind === "invoice") {
          config = api.getBusinessRazorpayCredentialsForSystem(orderMeta.businessId, orderMeta.companyId || null);
        } else if (!orderMeta) {
          const invoiceId = payload.invoiceId || payload.notes?.invoiceId || "";
          const invoice = invoiceId ? api.getInvoice(invoiceId) : null;
          if (invoice) config = api.getBusinessRazorpayCredentialsForSystem(invoice.businessId, invoice.companyId || null);
        }
        if (!verifyRazorpayWebhook(rawBody, req.headers["x-razorpay-signature"], config.webhookSecret)) {
          sendJson(res, 401, { error: "Invalid Razorpay webhook signature" });
          return;
        }
        if (providerEvidence) {
          const providerStatus = String(payload.status || payload.payment_status || "").trim().toLowerCase();
          const amountMinor = Number(payload.amount);
          if (!paymentId || !Number.isSafeInteger(amountMinor) || !payload.currency || providerStatus !== "captured") {
            sendJson(res, 400, { error: "Verified Razorpay payment evidence is incomplete or not captured." });
            return;
          }
          const completed = await api.completeVerifiedProviderPaymentAtomic({
            verifiedPaymentEvidence: true,
            provider: providerEvidence.provider,
            providerPaymentId: paymentId,
            providerOrderId: providerEvidence.providerOrderId || orderId,
            paymentRequestId: providerEvidence.paymentRequest.id,
            invoiceId: providerEvidence.invoice.id,
            businessId: providerEvidence.business.id,
            workspaceOwnerUserId: providerEvidence.workspace.ownerUserId,
            customerId: providerEvidence.invoice.customerId,
            amountMinor,
            currency: payload.currency,
            status: providerStatus,
          });
          sendJson(res, 200, {
            ok: true,
            completed: true,
            ...completed,
          });
          return;
        }
        if (orderMeta) {
          const transition = classifyRazorpaySubscriptionEvent({
            eventType: event,
            providerEventId,
            providerPaymentId: paymentId,
            paymentStatus: String(payload.status || payload.payment_status || "").toLowerCase(),
            amountValid: true,
            currencyValid: true,
          });
          if (!transition.mutateSubscription || isStaleSubscriptionEvent({
            currentPaymentId: orderMeta.gatewayPaymentId || "",
            providerPaymentId: paymentId,
          })) {
            if (wantsPostgresStorage(options)) {
              if (!providerEventId) {
                sendJson(res, 400, { error: "Verified Razorpay event identity is required." });
                return;
              }
              try {
                await api.recordProviderEventOutcome({
                  provider: "razorpay", providerEventId, providerOrderId: orderId, providerPaymentId: paymentId,
                  eventType: event, businessId: orderMeta.businessId || null, subscriptionId: orderMeta.subscriptionId || null,
                  outcome: transition.action === "pending" ? "PENDING_POLICY" : "IGNORED_STALE",
                  reasonCode: transition.reason || "stale-event", processingStatus: "recorded",
                  metadata: { source: "subscription-order-webhook" },
                });
              } catch {
                sendJson(res, 503, { error: "Razorpay event evidence could not be durably recorded." });
                return;
              }
            }
            sendJson(res, 202, { ok: true, accepted: true, transition: transition.action, reason: transition.reason || "stale-event" });
            return;
          }
          if (wantsPostgresStorage(options) && !providerEventId) {
            sendJson(res, 400, { error: "Verified Razorpay subscription webhook is missing its provider event identity." });
            return;
          }
          const activated = await activateVerifiedRazorpayOrder(orderMeta, paymentId, orderId, wantsPostgresStorage(options)
            ? { provider: "razorpay", providerEventId, eventType: event }
            : null);
          if (!activated) {
            sendJson(res, 404, { error: "Razorpay order could not be activated" });
            return;
          }
          if (activated.ok === false) {
            sendJson(res, activated.statusCode || 409, {
              ...(activated.code ? { code: activated.code } : {}),
              error: activated.error || "Razorpay order could not be activated.",
            });
            return;
          }
          sendJson(res, 200, activated);
          return;
        }
        const recorded = await api.recordGatewayPayment({
          invoiceId: payload.invoiceId || payload.notes?.invoiceId,
          paymentLinkId: payload.paymentLinkId || payload.payment_link_id || payload.id,
          amount: payload.amount ? Number(payload.amount) / 100 : payload.amountPaid,
          currency: payload.currency,
          razorpay_payment_id: paymentId,
          razorpay_order_id: orderId,
          gateway: "razorpay",
        });
        if (!recorded) {
          sendJson(res, 404, { error: "Invoice not found for payment webhook" });
          return;
        }
        const reportSync = await syncInvoicePaymentReportRows(recorded);
        sendJson(res, 200, { ok: true, ...recorded, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/auth/email-otp/request" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const mode = body.mode || "login";
        let existing;
        try {
          existing = await getUniqueUserByEmail(api, body.email ?? "");
        } catch {
          sendJson(res, 400, { error: "Unable to process this account request.", code: "IDENTITY_RESOLUTION_FAILED" });
          return;
        }
        if (mode === "signup" && existing) {
          sendJson(res, 409, {
            error: "You have already registered. Please login.",
            code: "USER_ALREADY_REGISTERED",
          });
          return;
        }
        if (mode === "login" && !existing) {
          sendJson(res, 404, {
            error: "This email is not registered yet. Please signup first.",
            code: "USER_NOT_REGISTERED",
          });
          return;
        }
        let otp;
        let provider = "local-email";
        if (useSupabaseEmailOtp) {
          try {
            const configuredBase = getPublicBaseUrl();
            const safeBase = /localhost|127\.0\.0\.1/i.test(configuredBase) ? "https://www.eazinvoice.com" : configuredBase;
            const otpTab = mode === "signup" ? "signup" : "login";
            otp = await supabaseEmailOtpRequester({
              email: body.email,
              redirectTo: `${safeBase}/apps/web/auth.html?tab=${otpTab}`,
            });
            provider = "supabase";
          } catch (supabaseError) {
            if (!authEmailSmtpReady()) {
              const diagnosticError = new Error(publicEmailOtpErrorMessage(supabaseError));
              diagnosticError.authOtpDiagnostics = publicAuthOtpDiagnostics({ supabaseError });
              throw diagnosticError;
            }
            try {
              otp = await requestAppSmtpEmailOtp({
                emailOtps,
                email: body.email,
                mode,
                sender: authEmailOtpSender,
              });
              provider = otp.provider;
            } catch (appSmtpError) {
              const diagnosticError = new Error("Supabase OTP failed and EazInvoice app SMTP fallback also failed. Check EMAIL_SMTP_* settings in Render.");
              diagnosticError.authOtpDiagnostics = publicAuthOtpDiagnostics({ supabaseError, appSmtpError });
              throw diagnosticError;
            }
          }
        } else {
          otp = emailOtps.request({
            email: body.email,
            mode,
          });
        }
        const response = {
          ok: true,
          provider,
          message: provider === "supabase"
            ? "Email OTP sent by Supabase"
            : provider === "app-smtp"
              ? "Email OTP sent by EazInvoice email service"
              : "Email OTP requested",
          email: otp.email,
          expiresInSeconds: otp.expiresInSeconds,
        };
        if (exposeDevelopmentOtp && otp.devOtp) response.devOtp = otp.devOtp;
        sendJson(res, 200, response);
      } catch (error) {
        const isRateLimit = /rate limit/i.test(error.message || "");
        sendJson(res, isRateLimit ? 429 : 400, {
          error: publicEmailOtpErrorMessage(error),
          diagnostics: error.authOtpDiagnostics || publicAuthOtpDiagnostics(),
        });
      }
      return;
    }

    if (url.pathname === "/auth/signup" && req.method === "POST") {
      const body = await readBody(req);
      try {
        if (useSupabaseEmailOtp) {
          try {
            await supabaseEmailOtpVerifier({ email: body.email, otp: body.otp });
          } catch (supabaseError) {
            try {
              emailOtps.verify({
                otp: body.otp,
                email: body.email,
                mode: "signup",
              });
            } catch {
              throw supabaseError;
            }
          }
        } else {
          emailOtps.verify({
            otp: body.otp,
            email: body.email,
            mode: "signup",
          });
        }
      } catch (error) {
        sendJson(res, 401, { error: error.message });
        return;
      }
      let existing;
      try {
        existing = await getUniqueUserByEmail(api, body.email ?? "");
      } catch (error) {
        sendJson(res, 400, { error: "Unable to process this account request.", code: "IDENTITY_RESOLUTION_FAILED" });
        return;
      }
      let passwordHash;
      let registrant;
      const normalizedPhone = normalizePhone(body.phone);
      try {
        passwordHash = hashPassword(body.password);
        registrant = readRegistrant(body);
      } catch (error) {
        sendJson(res, 400, { error: error.message });
        return;
      }
      let user;
      try {
        user = promoteAdmin(existing
          ? await api.updateUserAuthDetails(existing.id, {
            phone: normalizedPhone,
            mobileVerified: false,
            emailVerified: true,
            passwordHash,
            subscriberType: body.subscriberType || existing.subscriberType || "individual",
            registrant,
          })
          : await api.createUser({
          name: body.name ?? "",
          email: body.email ?? "",
          phone: normalizedPhone,
          mobileVerified: false,
          emailVerified: true,
          passwordHash,
          subscriberType: body.subscriberType || "individual",
          registrant,
          role: adminRoleForEmail(body.email) ? "admin" : "user",
          permissions: adminPermissionsForEmail(body.email),
        }));
      } catch (error) {
        console.error("AUTH_SIGNUP_PERSISTENCE_FAILURE", { code: error.code || "REGISTRATION_UNAVAILABLE" });
        sendJson(res, 503, { error: "Registration is temporarily unavailable. Please try again.", code: "REGISTRATION_UNAVAILABLE" });
        return;
      }
      const token = await sessions.create(user);
      sendJson(res, 201, { user, token });
      return;
    }

    if (url.pathname === "/auth/login" && req.method === "POST") {
      const body = await readBody(req);
      let existing;
      try {
        existing = await getUniqueUserByEmail(api, body.email ?? "");
      } catch (error) {
        sendJson(res, 401, { error: "Invalid email, password, or OTP", code: "IDENTITY_RESOLUTION_FAILED" });
        return;
      }
      if (!existing) {
        sendJson(res, 401, { error: "Invalid email, password, or OTP" });
        return;
      }
      if (!verifyPassword(body.password, existing.passwordHash)) {
        sendJson(res, 401, { error: "Invalid email, password, or OTP" });
        return;
      }
      try {
        if (useSupabaseEmailOtp) {
          try {
            await supabaseEmailOtpVerifier({ email: body.email, otp: body.otp });
          } catch (supabaseError) {
            try {
              emailOtps.verify({
                otp: body.otp,
                email: body.email,
                mode: "login",
              });
            } catch {
              throw supabaseError;
            }
          }
        } else {
          emailOtps.verify({
            otp: body.otp,
            email: body.email,
            mode: "login",
          });
        }
      } catch (error) {
        sendJson(res, 401, { error: error.message });
        return;
      }
      const user = promoteAdmin(existing
        ? await api.updateUserAuthDetails(existing.id, {
          emailVerified: true,
        })
        : null);
      const token = await sessions.create(user);
      sendJson(res, 200, { user, token });
      return;
    }

    if (url.pathname === "/auth/password-reset" && req.method === "POST") {
      const body = await readBody(req);
      let existing;
      try {
        existing = await getUniqueUserByEmail(api, body.email ?? "");
      } catch (error) {
        sendJson(res, 400, { error: "Unable to reset password. Check the email and OTP, then try again.", code: "IDENTITY_RESOLUTION_FAILED" });
        return;
      }
      if (!existing) {
        sendJson(res, 400, { error: "Unable to reset password. Check the email and OTP, then try again." });
        return;
      }
      try {
        if (useSupabaseEmailOtp) {
          try {
            await supabaseEmailOtpVerifier({ email: body.email, otp: body.otp });
          } catch (supabaseError) {
            try {
              emailOtps.verify({ otp: body.otp, email: body.email, mode: "reset-password" });
            } catch {
              throw supabaseError;
            }
          }
        } else {
          emailOtps.verify({ otp: body.otp, email: body.email, mode: "reset-password" });
        }
        const passwordHash = hashPassword(body.newPassword);
        const user = promoteAdmin(await api.updateUserAuthDetails(existing.id, {
          passwordHash,
          emailVerified: true,
        }));
        sendJson(res, 200, { ok: true, user });
      } catch (error) {
        sendJson(res, 400, { error: /password/i.test(error.message || "") ? error.message : "Unable to reset password. Check the email and OTP, then try again." });
      }
      return;
    }

    if (url.pathname === "/auth/google" && req.method === "POST") {
      sendJson(res, 410, {
        error: "Direct Google identity POST is disabled. Use /auth/google/start for verified OAuth.",
      });
      return;
    }
    if (url.pathname === "/auth/admin" && req.method === "POST") {
      sendJson(res, 410, { error: "Admin access now uses the normal signup and login flow." });
      return;
    }

    if (url.pathname === "/auth/google/start" && req.method === "GET") {
      const rawClientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
      const clientIdLooksPlaceholder = !rawClientId || /your[_-]?google|placeholder|example/i.test(rawClientId);
      const clientId = clientIdLooksPlaceholder ? "" : rawClientId;
      const redirectUri = String(process.env.GOOGLE_REDIRECT_URI || `${getPublicBaseUrl()}/auth/google/callback`).trim();
      if (!clientId) {
        sendJson(res, 500, {
          error: "Google login is not configured. Set a valid GOOGLE_CLIENT_ID in Render and keep GOOGLE_CLIENT_SECRET + GOOGLE_REDIRECT_URI aligned with Google OAuth settings.",
        });
        return;
      }
      const mode = ["signup", "login"].includes(String(url.searchParams.get("mode") || "").toLowerCase())
        ? String(url.searchParams.get("mode")).toLowerCase()
        : "login";
      const client = String(url.searchParams.get("client") || "web").toLowerCase() === "mobile" ? "mobile" : "web";
      const state = oauthStates.create({ mode, client });
      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", clientId);
      authUrl.searchParams.set("redirect_uri", redirectUri);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("scope", "openid email profile");
      authUrl.searchParams.set("state", state);
      authUrl.searchParams.set("access_type", "offline");
      authUrl.searchParams.set("prompt", "consent");
      res.writeHead(302, {
        ...securityHeaders(),
        Location: authUrl.toString(),
        "Access-Control-Allow-Origin": "*",
      });
      res.end();
      return;
    }

    if (url.pathname === "/auth/google/callback" && req.method === "GET") {
      const callbackState = url.searchParams.get("state") || "";
      const oauthState = oauthStates.consume(callbackState);
      const callbackError = url.searchParams.get("error") || "";
      const callbackErrorDescription = url.searchParams.get("error_description") || "";
      const oauthMode = ["signup", "login"].includes(String(oauthState?.mode || "")) ? oauthState.mode : "login";
      const oauthClient = oauthState?.client === "mobile" ? "mobile" : "web";

      const failAuth = (message) => {
        if (oauthClient === "mobile") {
          const deepLinkBase = String(process.env.MOBILE_APP_URL || "eazinvoice://auth/callback").trim();
          let deepLink = deepLinkBase;
          try {
            const parsedDeepLink = new URL(deepLinkBase);
            parsedDeepLink.searchParams.set("error", message);
            parsedDeepLink.searchParams.set("provider", "google");
            parsedDeepLink.searchParams.set("mode", oauthMode);
            deepLink = parsedDeepLink.toString();
          } catch {
            deepLink = `${deepLinkBase}?error=${encodeURIComponent(message)}&provider=google&mode=${encodeURIComponent(oauthMode)}`;
          }
          const fallback = new URL(`${getPublicBaseUrl()}/apps/mobile/index.html`);
          fallback.searchParams.set("error", message);
          fallback.searchParams.set("provider", "google");
          fallback.searchParams.set("mode", oauthMode);
          const html = `<!doctype html><html><body><script>window.location.href=${JSON.stringify(deepLink)};setTimeout(function(){window.location.href=${JSON.stringify(fallback.toString())};},1200);</script><p>Returning to EazInvoice appÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦</p></body></html>`;
          res.writeHead(200, securityHeaders({ "Content-Type": "text/html; charset=utf-8" }));
          res.end(html);
          return;
        }
        const destination = new URL(`${getPublicBaseUrl()}/apps/web/auth.html`);
        destination.searchParams.set("tab", oauthMode);
        destination.searchParams.set("error", message);
        res.writeHead(302, {
          ...securityHeaders(),
          Location: destination.toString(),
        });
        res.end();
      };

      if (callbackError) {
        const message = callbackErrorDescription || callbackError || "Google sign-in failed.";
        failAuth(message);
        return;
      }

      const code = url.searchParams.get("code");
      if (!code || !oauthState) {
        failAuth("Invalid Google OAuth callback.");
        return;
      }

      const rawClientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
      const clientIdLooksPlaceholder = !rawClientId || /your[_-]?google|placeholder|example/i.test(rawClientId);
      const clientId = clientIdLooksPlaceholder ? "" : rawClientId;
      const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
      const redirectUri = String(process.env.GOOGLE_REDIRECT_URI || `${getPublicBaseUrl()}/auth/google/callback`).trim();
      if (!clientId || !clientSecret) {
        failAuth("Google OAuth credentials are not configured.");
        return;
      }

      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });
      const tokenPayload = await tokenResponse.json();
      if (!tokenResponse.ok) {
        failAuth(tokenPayload.error_description || tokenPayload.error || "Google token exchange failed.");
        return;
      }

      const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      });
      const profile = await profileResponse.json();
      if (!profileResponse.ok) {
        failAuth(profile.error || "Google userinfo failed.");
        return;
      }
      if (!profile.email || profile.email_verified === false) {
        failAuth("Google identity is missing a verified email.");
        return;
      }

      let existing;
      try {
        existing = await getUniqueUserByEmail(api, profile.email || "");
      } catch (error) {
        failAuth("Unable to complete authenticated identity resolution.");
        return;
      }
      const user = existing
        ? promoteAdmin(await api.updateUserAuthDetails(existing.id, { emailVerified: true }))
        : promoteAdmin(await api.createUser({
          name: profile.name || profile.email || "Google User",
          email: profile.email || "google-user@example.com",
          emailVerified: true,
          role: adminRoleForEmail(profile.email) ? "admin" : "user",
          permissions: adminPermissionsForEmail(profile.email),
        }));
      const token = await sessions.create(user);

      if (oauthClient === "mobile") {
        const deepLinkBase = String(process.env.MOBILE_APP_URL || "eazinvoice://auth/callback").trim();
        let deepLink = deepLinkBase;
        try {
          const parsedDeepLink = new URL(deepLinkBase);
          parsedDeepLink.searchParams.set("token", token);
          parsedDeepLink.searchParams.set("provider", "google");
          parsedDeepLink.searchParams.set("mode", oauthMode);
          deepLink = parsedDeepLink.toString();
        } catch {
          deepLink = `${deepLinkBase}?token=${encodeURIComponent(token)}&provider=google&mode=${encodeURIComponent(oauthMode)}`;
        }
        const fallback = new URL(`${getPublicBaseUrl()}/apps/mobile/index.html`);
        fallback.searchParams.set("token", token);
        fallback.searchParams.set("provider", "google");
        fallback.searchParams.set("mode", oauthMode);
        const html = `<!doctype html><html><body><script>window.location.href=${JSON.stringify(deepLink)};setTimeout(function(){window.location.href=${JSON.stringify(fallback.toString())};},1200);</script><p>Returning to EazInvoice appÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦</p></body></html>`;
        res.writeHead(200, securityHeaders({ "Content-Type": "text/html; charset=utf-8" }));
        res.end(html);
        return;
      }

      const destination = new URL(`${getPublicBaseUrl()}/apps/web/index.html`);
      destination.searchParams.set("token", token);
      destination.searchParams.set("provider", "google");
      destination.searchParams.set("mode", oauthMode);
      const html = `<!doctype html><html><body><script>localStorage.setItem('eazinvoice_token', ${JSON.stringify(token)});window.location.href=${JSON.stringify(destination.toString())};</script></body></html>`;
      res.writeHead(200, securityHeaders({ "Content-Type": "text/html; charset=utf-8" }));
      res.end(html);
      return;
    }
if (url.pathname === "/wordpress/connection" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 200, api.validateWordPressConnection(body));
      } catch (error) {
        sendJson(res, /invalid|not found|revoked|does not belong/i.test(error.message) ? 401 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/__e2e__/session" && req.method === "POST") {
      if (!isE2eAuthConfigured()) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      try {
        const body = await readBody(req);
        sendJson(res, 201, await createE2eSession(body, req));
      } catch (error) {
        sendJson(res, /secret|local|disabled/i.test(error.message) ? 403 : 400, { error: error.message });
      }
      return;
    }

    const publicPaymentRequestMatch = url.pathname.match(/^\/public\/payment-requests\/([^/]+)$/);
    if (publicPaymentRequestMatch && req.method === "GET") {
      const token = decodeURIComponent(publicPaymentRequestMatch[1] || "");
      const publicPaymentRequest = api.getPublicPaymentRequest(token);
      if (!publicPaymentRequest) {
        sendJson(res, 404, { error: "Payment request not found" });
        return;
      }
      sendJson(res, 200, { paymentRequest: publicPaymentRequest });
      return;
    }

    if (publicPaymentRequestMatch && req.method === "POST") {
      const token = decodeURIComponent(publicPaymentRequestMatch[1] || "");
      try {
        const authority = api.getPublicPaymentRequestAuthority(token);
        if (!authority) {
          sendJson(res, 404, { error: "Payment request not found" });
          return;
        }
        const credentials = api.getBusinessRazorpayCredentialsForSystem(authority.businessId);
        if (!credentials || !["READY_TEST", "READY_LIVE"].includes(credentials.status)) {
          sendJson(res, 503, { error: "Business Razorpay merchant credentials are not ready for PaymentRequest collection." });
          return;
        }
        const result = await api.preparePublicPaymentRequest(token);
        if (!result) {
          sendJson(res, 404, { error: "Payment request not found" });
          return;
        }
        const request = result.paymentRequest;
        const safeIntent = (intent) => intent ? {
          provider: intent.provider,
          status: intent.status,
          providerOrderId: intent.providerOrderId || "",
          amount: intent.amount,
          currency: intent.currency,
          mode: intent.mode || "",
          createdAt: intent.createdAt || "",
          credentialVersionId: intent.credentialVersionId || "",
        } : null;
        if (result.idempotentReplay) {
          sendJson(res, 200, {
            paymentRequest: result.publicPaymentRequest,
            providerIntent: safeIntent(result.providerIntent),
            publicKeyId: credentials.keyId,
          });
          return;
        }
        if (result.recoveryRequired) {
          let matches;
          try {
            matches = await listRazorpayOrdersByReceipt(result.providerIntent.receipt, credentials);
          } catch {
            sendJson(res, 409, { code: "PROVIDER_RECOVERY_REQUIRED", error: "Provider intent recovery is required before another order can be created." });
            return;
          }
          if (matches.length !== 1) {
            sendJson(res, 409, {
              code: matches.length ? "PROVIDER_RECOVERY_AMBIGUOUS" : "PROVIDER_RECOVERY_REQUIRED",
              error: matches.length ? "Multiple provider orders match this PaymentRequest; manual recovery is required." : "Provider intent recovery is required before another order can be created.",
            });
            return;
          }
          const recovered = await api.recoverPaymentRequestProviderIntent(request.id, null, {
            providerOrder: matches[0],
            providerOrderId: matches[0].id,
            mode: credentials.mode,
            merchantAccountId: credentials.merchantAccountId,
            credentialVersionId: credentials.credentialVersionId,
            providerStatus: matches[0].status || "created",
          }, { businessId: request.businessId, workspaceOwnerUserId: request.workspaceOwnerUserId });
          if (recovered?.recoveryRequired) {
            sendJson(res, 409, { code: "PROVIDER_RECOVERY_REQUIRED", error: "Recovered provider evidence did not match this PaymentRequest." });
            return;
          }
          sendJson(res, 200, {
            paymentRequest: result.publicPaymentRequest,
            providerIntent: safeIntent(recovered.providerIntent),
            publicKeyId: credentials.keyId,
            recovered: true,
          });
          return;
        }
        const intent = result.providerIntent;
        const providerOrder = await razorpayRequest("/orders", {
          amount: Math.round(Number(intent.amount) * 100),
          currency: intent.currency,
          receipt: intent.receipt,
          notes: {
            eazinvoice_provider: "razorpay",
            paymentRequestId: request.id,
            invoiceId: request.invoiceId,
            businessId: request.businessId,
            workspaceOwnerUserId: request.workspaceOwnerUserId,
            receipt: intent.receipt,
          },
        }, credentials);
        if (!providerOrder?.id) throw new Error("Razorpay did not return a provider order identity.");
        const bound = await api.bindPaymentRequestProviderIntent(request.id, null, {
          providerOrderId: providerOrder.id,
          mode: credentials.mode,
          merchantAccountId: credentials.merchantAccountId,
          providerStatus: providerOrder.status || "created",
        }, { businessId: request.businessId, workspaceOwnerUserId: request.workspaceOwnerUserId });
        sendJson(res, 201, {
          paymentRequest: result.publicPaymentRequest,
          providerIntent: safeIntent(bound.providerIntent),
          publicKeyId: credentials.keyId,
        });
      } catch (error) {
        const status = error.code === "PAYMENT_REQUEST_NOT_PAYABLE" || error.code === "PAYMENT_REQUEST_AMOUNT_STALE" ? 409 : 502;
        sendJson(res, status, { error: error.message, code: error.code || "PUBLIC_PAYMENT_REQUEST_ERROR" });
      }
      return;
    }

    if (url.pathname === "/auth/logout" && req.method === "POST") {
      const logoutToken = extractToken(req);
      if (logoutToken) await sessions.revoke(logoutToken);
      sendJson(res, 200, { ok: true });
      return;
    }

    const token = extractToken(req);
    const sessionUser = token ? await sessions.get(token) : null;
    const user = sessionUser ? await api.resolveAuthenticatedUser(sessionUser.id, sessionUser) : null;
    if (!user) {
      sendJson(res, 401, { error: "Unauthorized" });
      return;
    }
    const previewPlan = getAdminPlanPreview(req, user);
    if (user.accountStatus === "restricted" && !isConfiguredAdminUser(user)) {
      sendJson(res, 403, {
        error: "Account restricted by admin",
        restrictedReason: user.restrictedReason || "Suspicious activity review",
      });
      return;
    }

    if (url.pathname === "/me" && req.method === "GET") {
      sendJson(res, 200, {
        user,
        plan: await resolvePlanSummary(api, user, previewPlan, options),
        admin: {
          authorized: isConfiguredAdminUser(user),
          email: getAdminIdentity().email,
          planPreview: previewPlan,
        },
      });
      return;
    }

    if (mandatoryKycEnforcementEnabled(options)) {
      const activation = resolveAccountActivationRequirements({
        user,
        companies: api.listCompanies(user),
      });
      const activationAllowedPaths = new Set([
        "/account/activation",
        "/profile/requirements",
        "/auth/logout",
      ]);
      if (!activation.complete && !activationAllowedPaths.has(url.pathname)) {
        sendJson(res, 428, {
          error: "Complete Account Activation before operational access.",
          code: "ACCOUNT_ACTIVATION_REQUIRED",
          activation,
        });
        return;
      }
    }

    if (url.pathname === "/admin/sessions/revoke" && req.method === "POST") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const body = await readBody(req);
      const targetToken = String(body.sessionToken || "").trim();
      if (!targetToken || targetToken.length > 512) {
        sendJson(res, 400, { error: "A valid target session is required." });
        return;
      }
      try {
        await sessions.revoke(targetToken, { userId: user.id, scope: "global-admin" });
      } catch (error) {
        sendJson(res, 503, { error: "Session revocation is temporarily unavailable." });
        return;
      }
      const targetReference = crypto.createHash("sha256").update(targetToken, "utf8").digest("hex");
      try {
        if (wantsPostgresStorage(options)) {
          await recordGlobalSessionRevocationAudit({
            actorUserId: user.id,
            targetSessionReference: targetReference,
            metadata: { scope: "global-admin" },
            idempotencyKey: `session.revoked:${user.id}:${targetReference}`,
          });
        } else {
          await api.recordBusinessAuditEvent(user, {
            category: "security",
            action: "session.revoked",
            outcome: "success",
            targetType: "session",
            targetId: targetReference,
            message: "An administrator revoked an authenticated session.",
            metadata: { scope: "global-admin", targetSessionReference: targetReference },
          });
        }
      } catch (error) {
        console.error("ADMIN_SESSION_REVOCATION_AUDIT_FAILURE", {
          code: error?.code || "AUDIT_PERSISTENCE_FAILURE",
          message: String(error?.message || "audit persistence failed").replace(/[\r\n]+/g, " ").slice(0, 240),
        });
        sendJson(res, 503, { error: "Session was revoked, but the security audit could not be persisted." });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    if (url.pathname === "/me" && req.method === "PATCH") {
      const body = await readBody(req);
      const registrant = body.registrant && typeof body.registrant === "object"
        ? {
          name: String(body.registrant.name || "").trim(),
          designation: String(body.registrant.designation || "").trim(),
          email: String(body.registrant.email || "").trim(),
          phone: normalizePhone(body.registrant.phone || ""),
        }
        : undefined;
      const newPassword = String(body.newPassword || "");
      if (newPassword && !verifyPassword(body.currentPassword, user.passwordHash)) {
        sendJson(res, 400, { error: "Current password is incorrect" });
        return;
      }
      const updated = await api.updateUserProfile(user.id, {
        name: body.name,
        phone: body.phone ? normalizePhone(body.phone) : undefined,
        panNumber: body.panNumber,
        aadhaarNumber: body.aadhaarNumber,
        subscriberType: body.subscriberType,
        registrant,
      });
      if (newPassword) {
        await api.updateUserAuthDetails(user.id, { passwordHash: hashPassword(newPassword) });
      }
      sendJson(res, 200, {
        user: updated,
        plan: api.getFreePlanSummary(updated, { previewPlan: getAdminPlanPreview(req, updated) }),
        admin: {
          authorized: isConfiguredAdminUser(updated),
          email: getAdminIdentity().email,
          planPreview: getAdminPlanPreview(req, updated),
        },
      });
      return;
    }

    if (url.pathname === "/admin/money" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      sendJson(res, 200, {
        admin: user,
        summary: api.summarizeMonetization(),
        subscriptions: api.listSubscriptions(),
        billingOrders: api.listBillingOrders(),
        monetization: api.listMonetization(),
      });
      return;
    }

    if (url.pathname === "/admin/subscription-audit" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const catalog = api.listPlans().map((plan) => ({
        plan: plan.plan,
        label: plan.label,
        monthlyAmount: plan.monthlyAmount ?? plan.amount ?? 0,
        annualAmount: plan.annualAmount ?? annualPlanCharge(plan),
        razorpayAmountPaise: Math.round(Number(plan.annualAmount ?? annualPlanCharge(plan)) * 100),
        billingCycle: plan.billingCycle || "yearly",
        expected: plan.plan === "free"
          ? "No paid checkout"
          : `${plan.currency || "INR"} ${plan.monthlyAmount ?? plan.amount}/month collected yearly as ${plan.currency || "INR"} ${plan.annualAmount ?? annualPlanCharge(plan)}`,
      }));
      const users = api.listUsers();
      const usersById = new Map(users.map((entry) => [entry.id, entry]));
      const subscriptions = api.listSubscriptions();
      const billingOrders = api.listBillingOrders();
      const rows = await Promise.all(subscriptions.map(async (subscription) => {
        const subscriber = usersById.get(subscription.userId) || null;
        const activeSummary = subscriber
          ? await resolvePlanSummary(api, subscriber, "", options)
          : null;
        const postgresStatus = {
          checked: false,
          status: "not_configured",
          message: "Postgres entitlement reads are not enabled for this request.",
        };
        if (subscriber && usePostgresEntitlements(options)) {
          try {
            const postgresSummary = await summarizePostgresEntitlements(subscriber);
            postgresStatus.checked = true;
            postgresStatus.status = postgresSummary.available && postgresSummary.plan === activeSummary?.plan
              ? "matched"
              : "mismatch";
            postgresStatus.message = postgresSummary.available
              ? `Postgres plan ${postgresSummary.plan || "free"} / runtime plan ${activeSummary?.plan || "free"}`
              : "Postgres entitlement summary was unavailable.";
          } catch (error) {
            postgresStatus.checked = true;
            postgresStatus.status = "failed";
            postgresStatus.message = error.message;
          }
        }
        return {
          ...subscription,
          userEmail: subscriber?.email || "",
          userName: subscriber?.name || "",
          activePlan: activeSummary?.plan || "free",
          activePlanLabel: activeSummary?.label || "Free",
          entitlementSync: postgresStatus,
        };
      }));
      const summary = rows.reduce((acc, subscription) => {
        const status = String(subscription.status || "active").toLowerCase();
        acc.total += 1;
        acc.byStatus[status] = (acc.byStatus[status] || 0) + 1;
        if (String(subscription.plan || "free").toLowerCase() !== "free") acc.paid += 1;
        if (subscription.entitlementSync?.status === "mismatch" || subscription.entitlementSync?.status === "failed") acc.syncIssues += 1;
        return acc;
      }, { total: 0, paid: 0, syncIssues: 0, byStatus: {} });
      sendJson(res, 200, { summary, catalog, subscriptions: rows, billingOrders });
      return;
    }

    if (url.pathname === "/admin/operations" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const users = api.listUsers();
      const subscriptions = api.listSubscriptions();
      const companies = api.listCompanies();
      const restricted = api.listRestrictedUsers();
      const billingOrders = api.listBillingOrders();
      const gateway = getGatewayStatus();
      const persistence = await api.getPersistenceStatus();
      const businessOwners = users.filter((entry) => api.getFreePlanSummary(entry).plan === "business");
      const businessReadiness = businessOwners.reduce((acc, owner) => {
        try {
          const settings = api.getBusinessSettings(owner);
          const emailSettings = settings.emailSettings || {};
          const paymentSettings = settings.paymentSettings || {};
          if (businessSmtpReady(emailSettings)) acc.smtpReady += 1;
          if (paymentSettings.status === "live_ready" || paymentSettings.status === "test_mode") acc.gatewayReady += 1;
          if (paymentSettings.paymentLinkEnabled) acc.paymentLinksEnabled += 1;
        } catch {
          acc.incomplete += 1;
        }
        return acc;
      }, { smtpReady: 0, gatewayReady: 0, paymentLinksEnabled: 0, incomplete: 0 });
      const subscriptionSummary = subscriptions.reduce((acc, subscription) => {
        const status = String(subscription.status || "active").toLowerCase();
        const plan = String(subscription.plan || "free").toLowerCase();
        acc.total += 1;
        acc.byStatus[status] = (acc.byStatus[status] || 0) + 1;
        if (plan !== "free") acc.paid += 1;
        return acc;
      }, { total: 0, paid: 0, byStatus: {} });
      const kycSummary = companies.reduce((acc, company) => {
        const status = String(company.reviewStatus || company.kycStatus || "pending").toLowerCase();
        acc.total += 1;
        acc.byStatus[status] = (acc.byStatus[status] || 0) + 1;
        return acc;
      }, { total: 0, byStatus: {} });
      const risks = [];
      if (!persistence.postgres?.configured || !persistence.postgres?.reachable) {
        risks.push({
          severity: "danger",
          area: "Database",
          message: persistence.postgres?.configured ? "Postgres is configured but not reachable." : "Postgres is not configured.",
          action: "Check DATABASE_URL and Render/Postgres availability before production writes.",
        });
      }
      if (!gateway.configured) {
        risks.push({
          severity: "attention",
          area: "Razorpay",
          message: "Platform Razorpay keys or webhook secret are incomplete.",
          action: "Complete live Razorpay environment variables before taking paid subscriptions.",
        });
      }
      if (subscriptionSummary.paid && !persistence.postgres?.reachable) {
        risks.push({
          severity: "danger",
          area: "Subscriptions",
          message: "Paid subscriptions exist while Postgres entitlement verification is unavailable.",
          action: "Restore Postgres before further paid subscription changes.",
        });
      }
      if (businessOwners.length && businessReadiness.smtpReady < businessOwners.length) {
        risks.push({
          severity: "attention",
          area: "Business SMTP",
          message: `${businessOwners.length - businessReadiness.smtpReady} Business workspace(s) do not have SMTP ready.`,
          action: "Ask workspace owners to validate email settings before relying on automated notices.",
        });
      }
      if (!risks.length) {
        risks.push({
          severity: "ready",
          area: "Operations",
          message: "No high-priority operational risk detected from the current summaries.",
          action: "Continue periodic audits after deployments and payment changes.",
        });
      }
      sendJson(res, 200, {
        generatedAt: new Date().toISOString(),
        summary: {
          users: {
            total: users.length,
            admins: users.filter((entry) => isConfiguredAdminUser(entry)).length,
            restricted: restricted.length,
          },
          subscriptions: subscriptionSummary,
          kyc: kycSummary,
          business: {
            owners: businessOwners.length,
            ...businessReadiness,
          },
          billing: {
            orders: billingOrders.length,
            captured: billingOrders.filter((order) => String(order.status || "").toLowerCase() === "captured").length,
          },
        },
        gateway,
        persistence,
        risks,
      });
      return;
    }

    if (url.pathname === "/admin/gateway" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      sendJson(res, 200, getGatewayStatus());
      return;
    }

    if (url.pathname === "/admin/persistence" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      sendJson(res, 200, await api.getPersistenceStatus());
      return;
    }

    if (url.pathname === "/admin/users" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      sendJson(res, 200, {
        users: api.listUsers(),
        restricted: api.listRestrictedUsers(),
      });
      return;
    }

        if (url.pathname === "/admin/kyc-review" && req.method === "GET") {
      if (!hasKycReviewAuthority(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const companies = await Promise.all(api.listCompanies().map((company) => sanitizeAdminKycCompany(company, uploadsDir, { api, documentService })));
      sendJson(res, 200, { companies });
      return;
    }

    if (url.pathname.startsWith("/admin/kyc-review/") && req.method === "GET") {
      if (!hasKycReviewAuthority(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const segments = url.pathname.split("/").filter(Boolean);
      const companyId = segments[2] || "";
      const company = api.listCompanies().find((entry) => entry.id === companyId);
      if (!company) {
        sendJson(res, 404, { error: "Company not found" });
        return;
      }

      if (segments.length === 3) {
        sendJson(res, 200, await sanitizeAdminKycCompany(company, uploadsDir, { api, documentService }));
        return;
      }

      if (segments.length === 5 && segments[3] === "documents") {
        const documentId = String(segments[4] || "").trim();
        if (!documentId) {
          sendJson(res, 400, { error: "Invalid document identifier" });
          return;
        }

        const normalizedReferences = normalizeKycDocumentReferences(company.kycDocuments || []);
        const registryReference = normalizedReferences.find((entry) => entry.documentId === documentId) || null;
        if (registryReference) {
          const registryRecord = api.getDocumentRecordById(registryReference.documentId);
          if (!registryRecord || String(registryRecord.classification || "") !== "kyc") {
            sendJson(res, 404, { error: "Document not found" });
            return;
          }
          try {
            const opened = await documentService.openDocumentForBusiness(registryRecord.id, {
              user,
              businessId: company.businessId,
            });
            const safeFileName = String(registryReference.fileName || registryRecord.originalFilename || "kyc_document").replace(/[^A-Za-z0-9._-]+/g, "_");
            const mimeType = String(registryRecord.mimeType || "application/octet-stream");
            res.writeHead(200, {
              ...securityHeaders({
                "Content-Type": mimeType,
                "Content-Disposition": `inline; filename="${safeFileName}"`,
                "Cache-Control": "no-store",
              }),
              ...(res.eazinvoiceCorsHeaders || {}),
              "X-Content-Type-Options": "nosniff",
            });
            res.end(opened.bytes);
            return;
          } catch (error) {
            const statusCode = Number(error?.statusCode || 410);
            if (statusCode === 409) {
              sendJson(res, 410, { error: "KYC document failed integrity verification and is unavailable. Ask the user to re-upload the document." });
              return;
            }
            if (statusCode === 410) {
              sendJson(res, 410, { error: "KYC document is no longer available. Ask the user to re-upload the document." });
              return;
            }
            if (statusCode === 401) {
              sendJson(res, 401, { error: "Authentication required" });
              return;
            }
            if (statusCode === 403) {
              sendJson(res, 403, { error: "Forbidden" });
              return;
            }
            sendJson(res, 404, { error: "Document not found" });
            return;
          }
        }

        if (!/^\d+$/.test(documentId)) {
          sendJson(res, 404, { error: "Document not found" });
          return;
        }

        const index = Number(documentId);
        const resolvedDocument = resolveCompanyDocumentEntry(company, index, uploadsDir);
        if (!resolvedDocument) {
          sendJson(res, 404, { error: "Document not found" });
          return;
        }
        if (!resolvedDocument.exists) {
          sendJson(res, 410, { error: "KYC document is no longer available. Ask the user to re-upload the document." });
          return;
        }
        let data;
        try {
          data = await fs.readFile(resolvedDocument.filePath);
        } catch {
          sendJson(res, 410, { error: "KYC document is no longer available. Ask the user to re-upload the document." });
          return;
        }
        const mimeType = resolvedDocument.mimeType;
        res.writeHead(200, {
          ...securityHeaders({
            "Content-Type": mimeType,
            "Content-Disposition": `inline; filename="${resolvedDocument.storedName.replace(/[^A-Za-z0-9._-]+/g, "_")}"`,
            "Cache-Control": "no-store",
          }),
          ...(res.eazinvoiceCorsHeaders || {}),
          "X-Content-Type-Options": "nosniff",
        });
        res.end(data);
        return;
      }

      sendJson(res, 404, { error: "Not found" });
      return;
    }

    if (url.pathname.startsWith("/admin/kyc-review/") && req.method === "PATCH") {
      if (!hasKycReviewAuthority(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const companyId = url.pathname.split("/")[3];
      const action = String(url.searchParams.get("action") || "").toLowerCase();
      const company = api.listCompanies().find((entry) => entry.id === companyId);
      if (!company) {
        sendJson(res, 404, { error: "Company not found" });
        return;
      }
      if (action === "approve") {
        if (!isInternationalCompany(company)) {
          sendJson(res, 403, { error: "Indian company approval requires authoritative online verification.", code: "ONLINE_VERIFICATION_REQUIRED" });
          return;
        }
        const body = await readBody(req).catch(() => ({}));
        const expectedRevision = internationalReviewRevision(company);
        if (body.submissionRevision && body.submissionRevision !== expectedRevision) {
          sendJson(res, 409, { error: "The submission changed. Reload the review before deciding.", code: "STALE_REVIEW_REVISION" });
          return;
        }
        const requirements = resolveProfileRequirements({ business: company, purpose: REQUIREMENT_PURPOSES.KYC_PAID_FEATURE });
        const documents = await resolveCompanyKycDocuments(company, uploadsDir, { api, documentService, reconcile: true });
        if (!requirements.complete || !documents.length || documents.some((document) => document.available === false)) {
          sendJson(res, 400, { error: "International company profile and all submitted documents must be complete and accessible before approval.", code: "INCOMPLETE_REVIEW_SUBMISSION" });
          return;
        }
        if (!kycDecisionAuthority) {
          sendJson(res, 503, { error: "Authoritative KYC decision persistence is unavailable.", code: "KYC_AUTHORITY_UNAVAILABLE" });
          return;
        }
        const decision = await kycDecisionAuthority.submit({ userId: user.id, permissions: user.permissions || [] }, {
          businessId: company.businessId || company.id,
          subjectUserId: company.ownerUserId,
          decision: "approved",
          verificationMethod: "manual_review",
          reason: String(body.notes || "").trim() || "KYC approved by authorized reviewer",
          decisionId: body.decisionId,
        });
        if (!decision) {
          sendJson(res, 503, { error: "Authoritative KYC decision was not committed.", code: "KYC_DECISION_NOT_COMMITTED" });
          return;
        }
        const updated = await api.updateCompanyKyc(companyId, {
          kycStatus: "verified",
          reviewStatus: "approved",
          reviewNotes: String(body.notes || "").trim(),
          reviewedAt: new Date().toISOString(),
          reviewedByUserId: user.id,
          verificationMethod: "manual_platform_review",
          authoritativeDecisionId: decision.decisionId,
          verificationLabel: "Verified by EazInvoice",
          verificationSubmissionRevision: expectedRevision,
        });
        await recordBusinessAudit(user, { businessId: company.businessId || company.id, eventType: "international_kyc_review", action: "approved", metadata: { companyId, submissionRevision: expectedRevision, reviewerUserId: user.id } }, { previewPlan }, "international-kyc-review-approved");
        sendJson(res, 200, await sanitizeAdminKycCompany(updated, uploadsDir, { api, documentService }));
        return;
      }
      if (!["reject", "revoke", "request_documents"].includes(action)) {
        sendJson(res, 400, { error: "Unsupported KYC review action.", code: "UNSUPPORTED_KYC_REVIEW_ACTION" });
        return;
      }
      const body = await readBody(req).catch(() => ({}));
      const reason = String(body.reason || body.notes || "").trim();
      if (!reason && action !== "request_documents") {
        sendJson(res, 400, { error: "A review reason is required." });
        return;
      }
      const reviewState = action === "request_documents" ? "additional_documents_required" : "rejected";
      if (["reject", "revoke"].includes(action) && !kycDecisionAuthority) {
        sendJson(res, 503, { error: "Authoritative KYC decision persistence is unavailable.", code: "KYC_AUTHORITY_UNAVAILABLE" });
        return;
      }
      if (["reject", "revoke"].includes(action)) {
        const decision = await kycDecisionAuthority.submit({ userId: user.id, permissions: user.permissions || [] }, {
          businessId: company.businessId || company.id,
          subjectUserId: company.ownerUserId,
          decision: action === "revoke" ? "revoked" : "rejected",
          verificationMethod: "manual_review",
          reason,
          decisionId: body.decisionId,
        });
        if (!decision) {
          sendJson(res, 503, { error: "Authoritative KYC decision was not committed.", code: "KYC_DECISION_NOT_COMMITTED" });
          return;
        }
      }
      const updated = await api.updateCompanyKyc(companyId, {
        kycStatus: reviewState,
        reviewStatus: reviewState,
        reviewNotes: reason,
        reviewedAt: new Date().toISOString(),
        reviewedByUserId: user.id,
        verificationMethod: "manual_platform_review",
      });
      await recordBusinessAudit(user, { businessId: company.businessId || company.id, eventType: "international_kyc_review", action, metadata: { companyId, reviewerUserId: user.id, reason } }, { previewPlan }, `international-kyc-review-${action}`);
      sendJson(res, 200, await sanitizeAdminKycCompany(updated, uploadsDir, { api, documentService }));
      return;
    }

    if (url.pathname === "/kyc/documents" && req.method === "POST") {
      const body = await readBody(req);
      const files = Array.isArray(body.files) ? body.files : [];
      if (!files.length) {
        sendJson(res, 400, { error: "No files to upload" });
        return;
      }

      const targetCompanyId = String(body.companyId || "").trim();
      const targetCompany = targetCompanyId ? api.listCompanies(user).find((entry) => entry.id === targetCompanyId) : null;
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || targetCompany?.ownerUserId || null,
        businessId: body.businessId || targetCompany?.businessId || null,
      }, targetCompany ? "manageSettings" : "writeRecords");

      const relatedEntityId = targetCompany?.id || workspace.businessId || workspace.ownerUserId;
      if (!relatedEntityId) {
        sendJson(res, 400, { error: "A business workspace is required for KYC document upload." });
        return;
      }

      const stored = [];
      for (const file of files) {
        try {
          const validated = validateUploadInput(file);
          const docType = normalizeKycDocumentType(file.documentType || file.kind || "supporting");
          const idempotencyKey = String(file.idempotencyKey || body.idempotencyKey || "").trim()
            || `kyc:${relatedEntityId}:${docType}:${crypto.createHash("sha256").update(validated.bytes).digest("hex")}`;
          const document = await documentService.putDocument({
            user,
            businessId: workspace.businessId,
            classification: "kyc",
            relatedEntityType: "company_kyc",
            relatedEntityId,
            originalFilename: String(file.fileName || "").trim(),
            mimeType: validated.mimeType,
            bytes: validated.bytes,
            idempotencyKey,
            retentionClass: "kyc",
            securityClass: "restricted",
          });
          const storageLeaf = String(document.storageKey || "").split("/").pop() || "";
          stored.push({
            id: document.id,
            documentId: document.id,
            documentType: docType,
            fileName: document.originalFilename || String(file.fileName || "").trim(),
            mimeType: document.mimeType,
            sizeBytes: document.sizeBytes,
            checksumSha256: document.checksumSha256,
            status: document.status,
            storedName: storageLeaf,
            filePath: "",
          });
        } catch (error) {
          const status = error instanceof UploadValidationError
            ? Number(error.statusCode || 400)
            : Number(error?.statusCode || 400);
          sendJson(res, status, { error: error.message || "Invalid upload payload" });
          return;
        }
      }
      if (targetCompany && isInternationalCompany(targetCompany)) {
        await api.updateCompanyKyc(targetCompany.id, {
          kycStatus: "pending_review",
          reviewStatus: "pending_review",
          kycMode: "manual-international",
          reviewNotes: "",
        });
      }
      sendJson(res, 201, { files: stored });
      return;
    }

    if (url.pathname === "/uploads" && req.method === "POST") {
      const body = await readBody(req);
      const files = Array.isArray(body.files) ? body.files : [];
      if (!files.length) {
        sendJson(res, 400, { error: "No files to upload" });
        return;
      }
      const stored = [];
      for (const file of files) {
        try {
          stored.push(await saveBase64File(file, { uploadsDir }));
        } catch (error) {
          const status = error instanceof UploadValidationError
            ? Number(error.statusCode || 400)
            : 400;
          sendJson(res, status, { error: error.message || "Invalid upload payload" });
          return;
        }
      }
      sendJson(res, 201, { files: stored });
      return;
    }
if (url.pathname.startsWith("/admin/users/") && req.method === "PATCH") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const userId = url.pathname.split("/")[3];
      const action = url.searchParams.get("action") || "restrict";
      const body = await readBody(req).catch(() => ({}));
      if (action === "permissions") {
        const targetUser = api.getUserById(userId);
        const requestedPermissions = Array.isArray(body.permissions) ? body.permissions : [];
        const permissions = adminRoleForEmail(targetUser?.email)
          ? requestedPermissions
          : requestedPermissions.filter((permission) => permission !== "admin");
        const updated = await api.setUserPermissions(userId, permissions);
        if (!updated) {
          sendJson(res, 404, { error: "User not found" });
          return;
        }
        sendJson(res, 200, updated);
        return;
      }
      const updated = await api.setUserRestriction(userId, {
        accountStatus: action === "restore" ? "active" : "restricted",
        restrictedReason: body.reason || (action === "restore" ? "" : "Suspicious activity review"),
        restrictedAt: action === "restore" ? "" : new Date().toISOString(),
      });
      if (!updated) {
        sendJson(res, 404, { error: "User not found" });
        return;
      }
      sendJson(res, 200, updated);
      return;
    }

    if (url.pathname === "/plan/free" && req.method === "GET") {
      sendJson(res, 200, await resolvePlanSummary(api, user, previewPlan, options));
      return;
    }

    if (url.pathname === "/plans" && req.method === "GET") {
      sendJson(res, 200, {
        active: await resolvePlanSummary(api, user, previewPlan, options),
        catalog: api.listPlans(),
      });
      return;
    }

    if (url.pathname === "/companies" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.listAuthorizedCompanies(user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      }));
      } catch (error) {
        sendJson(res, error?.code === "TENANT_ACCESS_DENIED" ? 403 : 400, {
          error: error.message,
          ...(error?.code ? { code: error.code } : {}),
        });
      }
      return;
    }

        if (url.pathname === "/companies" && req.method === "POST") {
      const body = await readBody(req);
      const entityType = String(body.entityType || "company").trim().toLowerCase();
      const isOnboardingProfile = body.profilePurpose === "onboarding";
      const kycValidation = validatePaidKycInput({ ...body, entityType });
      if (!isOnboardingProfile) {
        if (!kycValidation.ok) {
          sendJson(res, 400, { error: kycValidation.error });
          return;
        }
      }
      if (!await sendPlanLimitIfBlocked(res, api, user, previewPlan, options, { companies: 1 })) return;
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
      }, body.workspaceOwnerUserId ? "manageSettings" : "writeRecords");

      let authoritativeKycDocuments = [];
      try {
        authoritativeKycDocuments = await resolveAuthoritativeKycDocumentsForSave({
          body,
          company: {},
          businessId: workspace.businessId,
          user,
          api,
          documentService,
        });
      } catch (error) {
        sendJson(res, Number(error?.statusCode || 400), { error: error.message || "Invalid KYC document reference." });
        return;
      }
      const legacyDerived = deriveLegacyKycMetadataFromReferences(authoritativeKycDocuments);

      try {
        const created = await api.createCompanyForUser(user, {
        ...body,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
        entityType,
        country: kycValidation.country || normalizeKycCountry(body.country || body.kycCountry),
        kycCountry: kycValidation.country || normalizeKycCountry(body.country || body.kycCountry),
        gstNumber: isIndividualKycEntity(entityType) ? "" : body.gstNumber,
        aadhaarLast4: kycValidation.aadhaarLast4 || normalizeAadhaarLast4(body.aadhaarLast4 || body.aadhaarNumber),
        kycDocuments: authoritativeKycDocuments,
        documentNames: authoritativeKycDocuments.length ? legacyDerived.documentNames : (Array.isArray(body.documentNames) ? body.documentNames : []),
        documentFiles: authoritativeKycDocuments.length ? legacyDerived.documentFiles : (Array.isArray(body.documentFiles) ? body.documentFiles : []),
        kycStatus: isOnboardingProfile ? "not_submitted" : "pending",
        reviewStatus: "pending",
        reviewedAt: "",
        kycMode: "document-review",
        kycDocumentType: kycValidation.kycDocumentType || resolveKycDocumentType({
          country: body.country || body.kycCountry,
          entityType,
        }),
        });
        sendJson(res, 201, created);
      } catch (error) {
        sendJson(res, error?.code === "PROVISIONING_UNAVAILABLE" ? 503 : 400, {
          error: error.message,
          ...(error?.code ? { code: error.code } : {}),
        });
      }
      return;
    }

    if (url.pathname.startsWith("/companies/") && req.method === "PATCH") {
      const companyId = url.pathname.split("/")[2];
      const workspaceOwnerUserId = url.searchParams.get("workspaceOwnerUserId") || null;
      const existingCompany = api.listCompanies(user, { previewPlan, workspaceOwnerUserId }).find((company) => company.id === companyId);
      if (!existingCompany) {
        sendJson(res, 404, { error: "Company not found" });
        return;
      }
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: workspaceOwnerUserId || existingCompany.ownerUserId,
      }, "manageSettings");
      const body = await readBody(req);
      if (body.aadhaarLast4 === undefined && body.aadhaarNumber !== undefined) {
        body.aadhaarLast4 = normalizeAadhaarLast4(body.aadhaarNumber);
      }

      let authoritativeKycDocuments = [];
      try {
        authoritativeKycDocuments = await resolveAuthoritativeKycDocumentsForSave({
          body,
          company: existingCompany,
          businessId: workspace.businessId || existingCompany.businessId,
          user,
          api,
          documentService,
        });
      } catch (error) {
        sendJson(res, Number(error?.statusCode || 400), { error: error.message || "Invalid KYC document reference." });
        return;
      }

      const updates = {
        ...body,
      };
      if (authoritativeKycDocuments.length) {
        const legacyDerived = deriveLegacyKycMetadataFromReferences(authoritativeKycDocuments);
        updates.kycDocuments = authoritativeKycDocuments;
        updates.documentNames = legacyDerived.documentNames;
        updates.documentFiles = legacyDerived.documentFiles;
      } else if (body.kycDocuments !== undefined) {
        updates.kycDocuments = [];
      }

      let updated = await api.updateCompany(companyId, updates, {
        user,
        previewPlan,
        workspaceOwnerUserId: workspaceOwnerUserId || existingCompany.ownerUserId,
      });

      const touchedKycFields = companyHasKycSubmissionFields(body);
      const lifecycleBefore = normalizeKycStatus(existingCompany);
      const lifecycleAfter = normalizeKycStatus(updated);
      const completeAfterUpdate = isKycSubmissionComplete(updated);
      const shouldSubmitForReview = touchedKycFields
        && completeAfterUpdate
        && lifecycleBefore === "not_started"
        && lifecycleAfter === "not_started";

      if (shouldSubmitForReview) {
        updated = await api.updateCompanyKyc(companyId, {
          kycStatus: "pending",
          reviewStatus: "pending",
          reviewNotes: "",
          reviewedAt: "",
        }) || updated;
      }

      sendJson(res, 200, updated);
      return;
    }
if (url.pathname === "/customers" && req.method === "GET") {
      sendJson(res, 200, api.listCustomers(user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      }));
      return;
    }

    if (url.pathname === "/customers" && req.method === "POST") {
      const body = await readBody(req);
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      }, "writeRecords");
      if (!await sendPlanLimitIfBlocked(res, api, workspace.owner, previewPlan, { ...options, businessId: workspace.businessId }, { customers: 1 })) return;
      sendJson(res, 201, api.createCustomer({
        ...body,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      }, { user, previewPlan, workspaceOwnerUserId: body.workspaceOwnerUserId || null, businessId: body.businessId || null }));
      return;
    }

    if (url.pathname.startsWith("/customers/") && req.method === "PATCH") {
      const customerId = url.pathname.split("/")[2];
      const body = await readBody(req);
      const existing = api.getCustomer(customerId, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Customer not found or not available in this workspace." });
        return;
      }
      const customer = await api.updateCustomer(customerId, body, {
        user,
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || existing.ownerUserId || null,
        businessId: body.businessId || existing.businessId || null,
      });
      sendJson(res, 200, customer);
      return;
    }

    if (url.pathname.startsWith("/customers/") && req.method === "DELETE") {
      const customerId = url.pathname.split("/")[2];
      const customer = await api.deleteCustomer(customerId, user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      });
      if (!customer) {
        sendJson(res, 404, { error: "Customer not found or not available in this workspace." });
        return;
      }
      sendJson(res, 200, customer);
      return;
    }

    {
      const customerActionMatch = url.pathname.match(/^\/customers\/([^/]+)\/(reactivate)$/);
      if (customerActionMatch && req.method === "POST") {
        const [, customerId] = customerActionMatch;
        const body = await readBody(req).catch(() => ({}));
        const customer = await api.reactivateCustomer(customerId, user, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: body.businessId || url.searchParams.get("businessId") || null,
        });
        if (!customer) {
          sendJson(res, 404, { error: "Customer not found or not available in this workspace." });
          return;
        }
        sendJson(res, 200, customer);
        return;
      }
    }

    if (url.pathname === "/vendors" && req.method === "GET") {
      sendJson(res, 200, api.listVendors(user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      }));
      return;
    }

    if (url.pathname === "/vendors" && req.method === "POST") {
      const body = await readBody(req);
      sendJson(res, 201, api.createVendor({
        ...body,
        ownerUserId: body.workspaceOwnerUserId || user.id,
        businessId: body.businessId || null,
      }, { user, previewPlan, workspaceOwnerUserId: body.workspaceOwnerUserId || null, businessId: body.businessId || null }));
      return;
    }

    if (url.pathname.startsWith("/vendors/") && req.method === "PATCH") {
      const vendorId = url.pathname.split("/")[2];
      const body = await readBody(req);
      const existing = api.getVendor(vendorId, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Vendor not found or not available in this workspace." });
        return;
      }
      const vendor = await api.updateVendor(vendorId, body, {
        user,
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || existing.ownerUserId || null,
        businessId: body.businessId || existing.businessId || null,
      });
      sendJson(res, 200, vendor);
      return;
    }

    if (url.pathname.startsWith("/vendors/") && req.method === "DELETE") {
      const vendorId = url.pathname.split("/")[2];
      const vendor = await api.deleteVendor(vendorId, user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      });
      if (!vendor) {
        sendJson(res, 404, { error: "Vendor not found or not available in this workspace." });
        return;
      }
      sendJson(res, 200, vendor);
      return;
    }

    {
      const vendorActionMatch = url.pathname.match(/^\/vendors\/([^/]+)\/(reactivate)$/);
      if (vendorActionMatch && req.method === "POST") {
        const [, vendorId] = vendorActionMatch;
        const body = await readBody(req).catch(() => ({}));
        const vendor = await api.reactivateVendor(vendorId, user, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: body.businessId || url.searchParams.get("businessId") || null,
        });
        if (!vendor) {
          sendJson(res, 404, { error: "Vendor not found or not available in this workspace." });
          return;
        }
        sendJson(res, 200, vendor);
        return;
      }
    }

    if (url.pathname === "/billing/razorpay/order" && req.method === "POST") {
      try {
        const body = await readBody(req);
        let config = getRazorpayConfig();
        const kind = String(body.kind || "subscription").toLowerCase();
        let orderContext;

        if (kind === "subscription") {
          if (!config.enabled) {
            sendJson(res, 503, { error: "Razorpay platform billing is not configured yet." });
            return;
          }
          const planId = String(body.plan || "").toLowerCase();
          const selectedPlan = PAID_PLAN_CATALOG[planId];
          if (!selectedPlan) {
            sendJson(res, 400, { error: "Choose a valid paid plan." });
            return;
          }
          const eligibility = await evaluatePaidSubscriptionKycState(api, user, {
            companyId: body.companyId || "",
            requireSpecificCompany: Boolean(body.companyId),
            requireVerified: true,
            missingStatusCode: 409,
            authoritativeKycStateRepository,
          });
          if (!eligibility.ok) {
            sendJson(res, eligibility.statusCode || 409, {
              ...(eligibility.code ? { code: eligibility.code } : {}),
              error: eligibility.error,
            });
            return;
          }
          orderContext = {
            kind,
            userId: user.id,
            companyId: body.companyId || eligibility.companyId,
            plan: selectedPlan.plan,
            amount: annualPlanCharge(selectedPlan),
            monthlyAmount: selectedPlan.monthlyAmount ?? selectedPlan.amount,
            annualAmount: annualPlanCharge(selectedPlan),
            currency: selectedPlan.currency,
            billingCycle: "yearly",
            description: `${selectedPlan.label} plan - ${selectedPlan.currency} ${selectedPlan.monthlyAmount ?? selectedPlan.amount}/month billed yearly`,
          };
        } else if (kind === "invoice") {
          if (!hasPaidEntitlement(api, user, previewPlan)) {
            sendJson(res, 402, { error: getFeatureRequirement("razorpayCollections").message });
            return;
          }
          const invoice = api.getInvoice(body.invoiceId, user);
          if (!invoice) {
            sendJson(res, 404, { error: "Invoice not found" });
            return;
          }
          config = api.resolveBusinessRazorpayCredentials(user, {
            businessId: invoice.businessId,
            companyId: invoice.companyId || null,
            permission: "writeRecords",
          });
          if (!["READY_TEST", "READY_LIVE"].includes(config.status)) {
            sendJson(res, 503, { error: "Business Razorpay merchant credentials are not ready for Invoice collection." });
            return;
          }
          const amount = Number(api.getInvoiceOutstandingAmount(invoice.id, user, {
            businessId: invoice.businessId || null,
            workspaceOwnerUserId: invoice.ownerUserId || null,
          }) ?? 0);
          if (!Number.isFinite(amount) || amount <= 0) {
            sendJson(res, 400, { error: "This invoice has no pending balance." });
            return;
          }
          orderContext = {
            kind,
            userId: user.id,
            invoiceId: invoice.id,
            businessId: invoice.businessId || null,
            companyId: invoice.companyId || null,
            amount,
            currency: invoice.currency || "INR",
            description: `Invoice ${invoice.invoiceNumber || invoice.id}`,
          };
        } else {
          sendJson(res, 400, { error: "Unsupported Razorpay order type." });
          return;
        }

        const amountInPaise = Math.round(Number(orderContext.amount) * 100);
        const order = await razorpayRequest("/orders", {
          amount: amountInPaise,
          currency: orderContext.currency,
          receipt: `eaz_${kind}_${Date.now()}`.slice(0, 40),
          notes: {
            eazinvoice_kind: kind,
            userId: orderContext.userId,
            invoiceId: orderContext.invoiceId || "",
            companyId: orderContext.companyId || "",
            plan: orderContext.plan || "",
            billingCycle: orderContext.billingCycle || "",
          },
        }, config);
        await api.createBillingOrder({
          ...orderContext,
          gateway: "razorpay",
          gatewayOrderId: order.id,
          orderId: order.id,
          amount: amountInPaise / 100,
          status: "created",
        });
        sendJson(res, 201, {
          keyId: config.keyId,
          order,
          description: orderContext.description,
          prefill: {
            name: user.name || "",
            email: user.email || "",
            contact: user.phone || "",
          },
        });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/billing/razorpay/verify" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const orderId = String(body.razorpay_order_id || "");
        const paymentId = String(body.razorpay_payment_id || "");
        const signature = String(body.razorpay_signature || "");
        if (!orderId || !paymentId || !signature) {
          sendJson(res, 400, { error: "Missing Razorpay payment verification details." });
          return;
        }
        const orderMeta = api.getBillingOrderByGatewayOrderId(orderId);
        let config = getRazorpayConfig();
        if (orderMeta?.kind === "invoice") {
          const invoice = api.getInvoice(orderMeta.invoiceId, user);
          if (!invoice || invoice.businessId !== orderMeta.businessId) {
            sendJson(res, 404, { error: "Razorpay Invoice order was not found in this business." });
            return;
          }
          config = api.resolveBusinessRazorpayCredentials(user, {
            businessId: invoice.businessId,
            companyId: invoice.companyId || null,
            permission: "writeRecords",
          });
          if (!["READY_TEST", "READY_LIVE"].includes(config.status)) {
            sendJson(res, 503, { error: "Business Razorpay merchant credentials are not ready for Invoice collection." });
            return;
          }
        }
        if (!verifyRazorpaySignature({ orderId, paymentId, signature, keySecret: config.keySecret })) {
          sendJson(res, 401, { error: "Razorpay payment signature verification failed." });
          return;
        }
        if (!orderMeta || orderMeta.userId !== user.id) {
          sendJson(res, 404, { error: "Razorpay order was not found for this user session." });
          return;
        }
        const activated = await activateVerifiedRazorpayOrder(orderMeta, paymentId, orderId);
        if (!activated) {
          sendJson(res, 404, { error: "Razorpay order could not be activated." });
          return;
        }
        if (activated.ok === false) {
          sendJson(res, activated.statusCode || 409, {
            ...(activated.code ? { code: activated.code } : {}),
            error: activated.error || "Razorpay order could not be activated.",
          });
          return;
        }
        sendJson(res, 200, activated);
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/subscriptions" && req.method === "POST") {
      const body = await readBody(req);
      if (isPaidPlan(body)) {
        const eligibility = await evaluatePaidSubscriptionKycState(api, user, {
          companyId: body.companyId || "",
          requireSpecificCompany: Boolean(body.companyId),
          requireVerified: false,
          missingStatusCode: 400,
          authoritativeKycStateRepository,
        });
        if (!eligibility.ok) {
          sendJson(res, eligibility.statusCode || 400, {
            ...(eligibility.code ? { code: eligibility.code } : {}),
            error: eligibility.error,
          });
          return;
        }
        body.companyId = body.companyId || eligibility.companyId;
        body.status = eligibility.verified ? "payment_pending" : "kyc_pending";
        const selectedPlan = PAID_PLAN_CATALOG[String(body.plan || "").toLowerCase()];
        if (selectedPlan) {
          body.amount = annualPlanCharge(selectedPlan);
          body.monthlyAmount = selectedPlan.monthlyAmount ?? selectedPlan.amount;
          body.annualAmount = annualPlanCharge(selectedPlan);
          body.currency = selectedPlan.currency;
          body.billingCycle = "yearly";
        }
      }
      const subscription = await api.createSubscription({
        ...body,
        userId: user.id,
        adminUserId: isConfiguredAdminUser(user) ? user.id : null,
      });
      const entitlementSync = await syncUserSubscriptionEntitlements(subscription.userId, "subscription-endpoint");
      sendJson(res, 201, { ...subscription, entitlementSync });
      return;
    }

    if (url.pathname === "/subscriptions/expire" && req.method === "POST") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const body = await readBody(req).catch(() => ({}));
      const expired = await api.expireSubscriptions(body.now || new Date().toISOString());
      const userIds = [...new Set(expired.map((subscription) => subscription.userId).filter(Boolean))];
      const entitlementSync = [];
      for (const userId of userIds) {
        entitlementSync.push(await syncUserSubscriptionEntitlements(userId, "subscription-expiry"));
      }
      sendJson(res, 200, { expired, entitlementSync });
      return;
    }

    {
      const subscriptionLifecycleMatch = url.pathname.match(/^\/subscriptions\/([^/]+)\/(cancel|renew|downgrade)$/);
      if (subscriptionLifecycleMatch && req.method === "POST") {
        const [, subscriptionId, action] = subscriptionLifecycleMatch;
        const existing = await api.getAuthoritativeSubscription(subscriptionId);
        if (!existing) {
          sendJson(res, 404, { error: "Subscription not found" });
          return;
        }
        if (!canManageSubscription(user, existing)) {
          sendJson(res, 403, { error: "Forbidden" });
          return;
        }
        const body = await readBody(req).catch(() => ({}));
        if (action === "cancel") {
          const cancelled = await api.cancelSubscription(subscriptionId, body);
          await sendSubscriptionLifecycleResult(res, cancelled, "subscription-cancelled");
          return;
        }
        if (action === "renew") {
          const plan = PLAN_CATALOG[String(existing.plan || "free").toLowerCase()] || PLAN_CATALOG.free;
          const renewingPaidPlan = isPaidPlan({
            plan: plan.plan,
            amount: annualPlanCharge(plan),
          });
          if (renewingPaidPlan) {
            const subscriptionUser = api.getUserById(existing.userId);
            const eligibility = await evaluatePaidSubscriptionKycEligibility(api, subscriptionUser, {
              companyId: existing.companyId || body.companyId || "",
              requireSpecificCompany: Boolean(existing.companyId || body.companyId),
              authoritativeKycStateRepository,
            });
            if (!eligibility.ok) {
              sendJson(res, eligibility.statusCode, {
                ...(eligibility.code ? { code: eligibility.code } : {}),
                error: eligibility.error,
              });
              return;
            }
          }
          const renewed = await api.renewSubscription(subscriptionId, {
            ...body,
            amount: body.amount ?? annualPlanCharge(plan),
            monthlyAmount: body.monthlyAmount ?? (plan.monthlyAmount ?? plan.amount),
            annualAmount: body.annualAmount ?? annualPlanCharge(plan),
            currency: body.currency ?? plan.currency,
            billingCycle: "yearly",
          });
          await sendSubscriptionLifecycleResult(res, renewed, "subscription-renewed");
          return;
        }
        if (action === "downgrade") {
          const targetPlanId = String(body.plan || "free").trim().toLowerCase();
          const targetPlan = PLAN_CATALOG[targetPlanId];
          if (!targetPlan) {
            sendJson(res, 400, { error: "Choose a valid target plan." });
            return;
          }
          if (isPaidPlan({ plan: targetPlan.plan, amount: annualPlanCharge(targetPlan) })) {
            const subscriptionUser = api.getUserById(existing.userId);
            const eligibility = await evaluatePaidSubscriptionKycEligibility(api, subscriptionUser, {
              companyId: existing.companyId || body.companyId || "",
              requireSpecificCompany: Boolean(existing.companyId || body.companyId),
              authoritativeKycStateRepository,
            });
            if (!eligibility.ok) {
              sendJson(res, eligibility.statusCode, {
                ...(eligibility.code ? { code: eligibility.code } : {}),
                error: eligibility.error,
              });
              return;
            }
          }
          const downgraded = await api.createSubscription({
            subscriberType: existing.subscriberType || "individual",
            subscriberName: existing.subscriberName || user.name || user.email || "Subscriber",
            companyId: existing.companyId || null,
            userId: existing.userId,
            groupName: existing.groupName || "",
            plan: targetPlan.plan,
            amount: targetPlan.plan === "free" ? 0 : annualPlanCharge(targetPlan),
            monthlyAmount: targetPlan.monthlyAmount ?? targetPlan.amount,
            annualAmount: targetPlan.plan === "free" ? 0 : annualPlanCharge(targetPlan),
            currency: targetPlan.currency,
            billingCycle: "yearly",
            status: "active",
            adminUserId: isConfiguredAdminUser(user) ? user.id : existing.adminUserId || null,
            gateway: body.gateway || "manual",
            gatewayPaymentId: body.gatewayPaymentId || "",
            gatewayOrderId: body.gatewayOrderId || "",
            previousSubscriptionId: existing.id,
            lifecycleAction: "downgrade",
          });
          await sendSubscriptionLifecycleResult(res, downgraded, "subscription-downgraded", 201);
          return;
        }
      }
    }

    if (url.pathname === "/subscriptions/me" && req.method === "GET") {
      sendJson(res, 200, await resolveUserSubscriptions(api, user, options));
      return;
    }

    if (url.pathname === "/reports/summary" && req.method === "GET") {
      if (!usePostgresDashboardReports(options)) {
        sendJson(res, 200, {
          available: false,
          reason: "Postgres dashboard reports are not enabled.",
        });
        return;
      }
      try {
        sendJson(res, 200, await api.summarizePostgresReports(user, Object.fromEntries(url.searchParams.entries())));
      } catch (error) {
        sendJson(res, 500, {
          available: false,
          error: error.message,
        });
      }
      return;
    }

    if (url.pathname === "/accounting/summary" && req.method === "GET") {
      if (!options.tenantRuntimePool) {
        sendJson(res, 200, {
          available: false,
          reason: "Postgres is not configured.",
        });
        return;
      }
      try {
        sendJson(res, 200, {
          available: true,
          ...(await api.getAccountingSummary(user, Object.fromEntries(url.searchParams.entries()))),
        });
      } catch (error) {
        sendJson(res, 500, {
          available: false,
          error: error.message,
        });
      }
      return;
    }

    if (url.pathname === "/accounting/accounts" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.getLedgerAccounts(user, Object.fromEntries(url.searchParams.entries())));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/accounts" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const workspace = api.resolveRecordsWorkspaceAccess(user, {
          previewPlan,
          businessId: body.businessId || body.companyId || null,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        }, "writeRecords");
        sendJson(res, 201, await api.createLedgerAccount(user, body, {
          companyId: body.companyId || null,
          workspaceOwnerUserId: workspace.ownerUserId,
        }));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/accounting/accounts/") && url.pathname.endsWith("/ledger") && req.method === "GET") {
      try {
        const parts = url.pathname.split("/");
        const accountId = decodeURIComponent(parts[3] || "");
        sendJson(res, 200, await api.getLedgerAccountEntries(user, accountId, Object.fromEntries(url.searchParams.entries())));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/event-ledger" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.listAccountingEventLedger(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/ledger-transactions" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.listLedgerTransactions(user, Object.fromEntries(url.searchParams.entries())));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/reconciliation" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.reconcileAccounting(user, Object.fromEntries(url.searchParams.entries())));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/journals/reverse" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, await api.reverseJournal(user, body, { businessId: body.businessId || null }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/journals" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.getJournalEntries(user, Object.fromEntries(url.searchParams.entries())));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/journals" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const workspace = api.resolveRecordsWorkspaceAccess(user, {
          previewPlan,
          businessId: body.businessId || body.companyId || null,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        }, "writeRecords");
        sendJson(res, 201, await api.createJournalEntry(user, body, {
          companyId: body.companyId || null,
          workspaceOwnerUserId: workspace.ownerUserId,
        }));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/books" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.getBookEntries(user, Object.fromEntries(url.searchParams.entries())));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/gst-summary" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.getGstComplianceSummary(user, Object.fromEntries(url.searchParams.entries())));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    const financialReportRoutes = new Map([
      ["/reports/profit-loss", "profit-loss"],
      ["/reports/receivables", "receivables"],
      ["/reports/ageing", "ageing"],
      ["/reports/sales", "sales"],
      ["/reports/gst-summary", "gst-summary"],
      ["/reports/payments", "payments"],
      ["/reports/purchase-register", "purchase-register"],
      ["/reports/expense-summary", "expense-summary"],
      ["/reports/vendor-payables", "vendor-payables"],
      ["/reports/payables-ageing", "payables-ageing"],
      ["/reports/vendor-payments", "vendor-payments"],
      ["/reports/credit-notes", "credit-notes"],
      ["/reports/vendor-credits", "vendor-credits"],
      ["/reports/customer-refunds", "customer-refunds"],
      ["/reports/vendor-refunds", "vendor-refunds"],
      ["/reports/bank-reconciliation", "bank-reconciliation"],
      ["/reports/gst-sales-register", "gst-sales-register"],
      ["/reports/gst-purchase-register", "gst-purchase-register"],
      ["/reports/gst-reconciliation", "gst-reconciliation"],
      ["/reports/tds-register", "tds-register"],
      ["/reports/tds-reconciliation", "tds-reconciliation"],
      ["/reports/compliance-readiness", "compliance-readiness"],
      ["/reports/compliance-obligations", "compliance-obligations"],
      ["/reports/balance-sheet", "balance-sheet"],
      ["/reports/year-end-readiness", "year-end-readiness"],
      ["/reports/year-end-preview", "year-end-preview"],
      ["/reports/year-end-report-bundle", "year-end-report-bundle"],
      ["/reports/opening-roll-forward", "opening-roll-forward"],
      ["/reports/comparative-financial-years", "comparative-financial-years"],
      ["/reports/reconciliation", "reconciliation"],
      ["/reports/financial-bundle", "bundle"],
      ["/accounting/trial-balance", "trial-balance"],
      ["/accounting/general-ledger", "general-ledger"],
    ]);
    if (financialReportRoutes.has(url.pathname) && req.method === "GET") {
      try {
        sendJson(res, 200, await api.getFinancialReport(user, financialReportRoutes.get(url.pathname), {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
          from: url.searchParams.get("from") || "",
          to: url.searchParams.get("to") || "",
          asOf: url.searchParams.get("asOf") || "",
          accountId: url.searchParams.get("accountId") || "",
          accountCode: url.searchParams.get("accountCode") || "",
          bankAccountId: url.searchParams.get("bankAccountId") || "",
          financialYear: url.searchParams.get("financialYear") || "",
          closeDate: url.searchParams.get("closeDate") || "",
          includeClosingEntries: url.searchParams.get("includeClosingEntries") === "true",
          includeSettled: url.searchParams.get("includeSettled") === "true",
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/reports" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listReports(user, {
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/reports" && req.method === "POST") {
      const body = await readBody(req);
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      }, "writeRecords");
      sendJson(res, 201, api.createReport({
        ...body,
        ownerUserId: workspace.ownerUserId,
        businessId: workspace.businessId,
      }));
      return;
    }

    if (url.pathname === "/vendor-bills" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listVendorBills(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/vendor-bills" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.createVendorBill(body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/vendor-bills/") && url.pathname.endsWith("/payments") && req.method === "POST") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const body = await readBody(req);
        const result = await api.recordVendorBillPayment(id, body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!result) {
          sendJson(res, 404, { error: "Vendor bill not found.", paymentOutcome: "not_recorded" });
        } else {
          sendJson(res, 201, result);
        }
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), {
          error: error.message,
          paymentOutcome: error.paymentOutcome === "not_recorded" ? "not_recorded" : "unknown",
        });
      }
      return;
    }

    if (url.pathname.startsWith("/vendor-bills/") && req.method === "GET") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const bill = api.getVendorBill(id, user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        });
        if (!bill) sendJson(res, 404, { error: "Vendor bill not found" });
        else sendJson(res, 200, bill);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/vendor-bills/") && req.method === "PATCH") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const body = await readBody(req);
        const bill = await api.updateVendorBill(id, body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!bill) sendJson(res, 404, { error: "Vendor bill not found" });
        else sendJson(res, 200, bill);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/expense-categories" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.listExpenseCategories(user, {
          previewPlan,
          includeInactive: url.searchParams.get("includeInactive") === "true",
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) { sendJson(res, knownRequestErrorStatus(error), { error: error.message }); }
      return;
    }

    if (url.pathname === "/expense-categories" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, await api.createExpenseCategory(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) { sendJson(res, knownRequestErrorStatus(error), { error: error.message }); }
      return;
    }

    if (url.pathname.startsWith("/expense-categories/") && req.method === "PATCH") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const body = await readBody(req);
        const result = await api.updateExpenseCategory(id, user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!result) sendJson(res, 404, { error: "Expense category not found" });
        else sendJson(res, 200, result);
      } catch (error) { sendJson(res, knownRequestErrorStatus(error), { error: error.message }); }
      return;
    }

    if (url.pathname === "/expenses" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listExpenses(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) { sendJson(res, knownRequestErrorStatus(error), { error: error.message }); }
      return;
    }

    if (url.pathname === "/expenses" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, await api.createExpense(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) { sendJson(res, knownRequestErrorStatus(error), { error: error.message }); }
      return;
    }

    if (url.pathname.startsWith("/expenses/") && url.pathname.endsWith("/reverse") && req.method === "POST") {
      try {
        const parts = url.pathname.split("/");
        const id = decodeURIComponent(parts[2] || "");
        const body = await readBody(req);
        const result = await api.reverseExpense(id, body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!result) sendJson(res, 404, { error: "Expense not found" });
        else sendJson(res, 200, result);
      } catch (error) { sendJson(res, knownRequestErrorStatus(error), { error: error.message }); }
      return;
    }

    if (url.pathname.startsWith("/expenses/") && req.method === "GET") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const expense = api.getExpense(id, user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        });
        if (!expense) sendJson(res, 404, { error: "Expense not found" });
        else sendJson(res, 200, expense);
      } catch (error) { sendJson(res, knownRequestErrorStatus(error), { error: error.message }); }
      return;
    }

    if (url.pathname === "/credit-notes" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listCreditNotes(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/credit-notes" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.createSalesCreditNote(body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/credit-notes/") && req.method === "GET") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const note = api.getCreditNote(id, user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        });
        if (!note) sendJson(res, 404, { error: "Credit note not found" });
        else sendJson(res, 200, note);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/credit-notes/") && req.method === "PATCH") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const body = await readBody(req);
        const note = await api.updateCreditNote(id, body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!note) sendJson(res, 404, { error: "Credit note not found" });
        else sendJson(res, 200, note);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/vendor-credits" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listVendorCredits(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/vendor-credits" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.createVendorCredit(body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/vendor-credits/") && req.method === "GET") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const credit = api.getVendorCredit(id, user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        });
        if (!credit) sendJson(res, 404, { error: "Vendor credit not found" });
        else sendJson(res, 200, credit);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/vendor-credits/") && req.method === "PATCH") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const body = await readBody(req);
        const credit = await api.updateVendorCredit(id, body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!credit) sendJson(res, 404, { error: "Vendor credit not found" });
        else sendJson(res, 200, credit);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/payment-reversals" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listPaymentReversals(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/payment-reversals" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, await api.reverseCustomerPayment(body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/vendor-payment-reversals" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listVendorPaymentReversals(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/vendor-payment-reversals" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, await api.reverseVendorPayment(body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/customer-refunds" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listCustomerRefunds(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/customer-refunds" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, await api.createCustomerRefund(body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/vendor-refunds" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listVendorRefunds(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/vendor-refunds" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.createVendorRefund(body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/periods" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.listAccountingPeriods(user, {
          sessionToken: token,
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/periods" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const businessId = String(body.businessId || "").trim();
        if (!authorizationResolver) throw new AuthorizationError("AUTHENTICATION_REQUIRED", "Accounting authorization is unavailable.");
        if (candidateAccountingPeriodWritesEnabled) {
          const result = await accountingPeriodWriteAdapters.create({ sessionToken: token, ...body, businessId });
          sendJson(res, 201, normalizeCandidateAccountingPeriod(result?.rows?.[0] || result));
          return;
        }
        const authorization = await authorizationResolver.authorizeCompany({
          sessionToken: token,
          businessId,
          permission: PERMISSIONS.ACCOUNTING_WRITE,
        });
        const authorizedUser = { ...user, ...(authorization.user || {}), id: authorization.actorUserId };
        sendJson(res, 201, await api.getOrCreateAccountingPeriod(authorizedUser, { ...body, businessId, actorUserId: authorization.actorUserId }, {
          previewPlan,
          workspaceOwnerUserId: null,
          businessId,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/periods/readiness" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.getAccountingPeriodReadiness(user, {
          accountingDate: url.searchParams.get("accountingDate") || url.searchParams.get("date") || "",
          businessId: url.searchParams.get("businessId") || null,
        }, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/periods/status" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const businessId = String(body.businessId || "").trim();
        if (!authorizationResolver) throw new AuthorizationError("AUTHENTICATION_REQUIRED", "Accounting authorization is unavailable.");
        if (candidateAccountingPeriodWritesEnabled) {
          const action = String(body.action || body.status || "").trim().toLowerCase();
          if (!["soft_close", "close", "reopen"].includes(action)) {
            const error = new Error("Unsupported accounting-period status transition.");
            error.statusCode = 400;
            throw error;
          }
          if (!String(body.reason || body.notes || "").trim()) {
            const error = new Error("A period close/reopen reason is required.");
            error.statusCode = 400;
            throw error;
          }
          const result = await accountingPeriodWriteAdapters.transition({ sessionToken: token, ...body, businessId, action });
          sendJson(res, 200, normalizeCandidateAccountingPeriod(result?.rows?.[0] || result));
          return;
        }
        const authorization = await authorizationResolver.authorizeCompany({
          sessionToken: token,
          businessId,
          permission: PERMISSIONS.ACCOUNTING_WRITE,
        });
        const authorizedUser = { ...user, ...(authorization.user || {}), id: authorization.actorUserId };
        sendJson(res, 200, await api.changeAccountingPeriodStatus(authorizedUser, { ...body, businessId, actorUserId: authorization.actorUserId }, {
          previewPlan,
          workspaceOwnerUserId: null,
          businessId,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/opening-balances" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.listOpeningBalanceSets(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/opening-balances" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, await api.createOpeningBalanceSet(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/accounting/opening-balances/") && req.method === "PATCH") {
      try {
        const body = await readBody(req);
        const id = decodeURIComponent(url.pathname.split("/")[3] || "");
        sendJson(res, 200, api.updateOpeningBalanceSet(user, id, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/financial-years" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listFinancialYears(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/year-end-closes" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listYearEndCloses(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/year-end-close/readiness" && req.method === "GET") {
      try {
        sendJson(res, 200, api.getYearEndCloseReadiness(user, {
          businessId: url.searchParams.get("businessId") || null,
          financialYear: url.searchParams.get("financialYear") || "",
          closeDate: url.searchParams.get("closeDate") || "",
        }, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/year-end-close/preview" && req.method === "GET") {
      try {
        sendJson(res, 200, api.previewYearEndClose(user, {
          businessId: url.searchParams.get("businessId") || null,
          financialYear: url.searchParams.get("financialYear") || "",
          closeDate: url.searchParams.get("closeDate") || "",
        }, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/accounting/year-end-close" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.executeYearEndClose(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/accounting/year-end-closes/") && url.pathname.endsWith("/reopen") && req.method === "POST") {
      try {
        const body = await readBody(req);
        const id = decodeURIComponent(url.pathname.split("/")[3] || "");
        sendJson(res, 200, api.reopenYearEndClose(user, id, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/tax-profile" && req.method === "GET") {
      try {
        sendJson(res, 200, api.getBusinessTaxProfile(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/tax-profile" && req.method === "PUT") {
      try {
        const body = await readBody(req);
        sendJson(res, 200, api.updateBusinessTaxProfile(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/tax/registrations" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listTaxRegistrations(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/tax/registrations" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.createTaxRegistration(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/compliance/rule-sets" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listComplianceRuleSets(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
          jurisdiction: url.searchParams.get("jurisdiction") || "",
          taxType: url.searchParams.get("taxType") || "",
          ruleKey: url.searchParams.get("ruleKey") || "",
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/compliance/rule-sets" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.createComplianceRuleSet(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/compliance/obligations" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.createComplianceObligation(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/compliance/obligations/") && req.method === "PATCH") {
      try {
        const body = await readBody(req);
        const id = decodeURIComponent(url.pathname.split("/")[3] || "");
        const obligation = await api.updateComplianceObligation(user, id, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!obligation) sendJson(res, 404, { error: "Compliance obligation not found" });
        else sendJson(res, 200, obligation);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/bank/accounts" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listBankAccounts(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/bank/accounts" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.createBankAccount(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/bank/statement-lines" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listBankStatementLines(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
          bankAccountId: url.searchParams.get("bankAccountId") || "",
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/bank/statement-imports" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.importBankStatement(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/bank/statement-lines/") && url.pathname.endsWith("/suggestions") && req.method === "GET") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[3] || "");
        const suggestions = api.suggestBankMatches(user, id, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
          toleranceDays: url.searchParams.get("toleranceDays") || "",
        });
        if (!suggestions) sendJson(res, 404, { error: "Statement line not found" });
        else sendJson(res, 200, suggestions);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/bank/reconciliation/matches" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, api.confirmBankMatch(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/bank/reconciliation/matches/") && req.method === "DELETE") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[4] || "");
        const match = await api.unmatchBankReconciliation(user, id, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        });
        if (!match) sendJson(res, 404, { error: "Reconciliation match not found" });
        else sendJson(res, 200, match);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/bank/reconciliation/summary" && req.method === "GET") {
      try {
        sendJson(res, 200, api.getBankReconciliationSummary(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
          bankAccountId: url.searchParams.get("bankAccountId") || "",
          from: url.searchParams.get("from") || "",
          to: url.searchParams.get("to") || "",
          openingBalance: url.searchParams.get("openingBalance") || undefined,
          closingBalance: url.searchParams.get("closingBalance") || undefined,
        }));
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/team" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listTeamMembers(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        }));
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/workspaces" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.listBusinessWorkspaces(user));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/audit-events" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listBusinessAuditEvents(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
          companyId: url.searchParams.get("companyId") || null,
          category: url.searchParams.get("category") || "",
          action: url.searchParams.get("action") || "",
          outcome: url.searchParams.get("outcome") || "",
          actor: url.searchParams.get("actor") || "",
          dateFrom: url.searchParams.get("dateFrom") || "",
          dateTo: url.searchParams.get("dateTo") || "",
          limit: url.searchParams.get("limit") || 50,
        }));
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/notifications" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listBusinessNotifications(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
          companyId: url.searchParams.get("companyId") || null,
        }));
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/notifications/retry" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const retryType = String(body.type || body.retryType || "").trim().toLowerCase();
        const targetId = String(body.targetId || body.sourceId || "").trim();
        const workspaceOptions = {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          companyId: body.companyId || null,
        };
        let result = null;

        if (retryType === "team_access") {
          api.requireBusinessWorkspaceAccess(user, workspaceOptions, "manageTeam");
          let member = api.listTeamMembers(user, workspaceOptions).find((entry) => entry.id === targetId);
          if (!member) {
            sendJson(res, 404, { error: "Team member not found" });
            return;
          }
          const deliverySettings = api.getBusinessEmailDeliverySettings(user, workspaceOptions);
          let deliveryStatus = "not_configured";
          let deliveryMessage = smtpNotConfiguredMessage("send the sub-user access email");
          if (businessSmtpReady(deliverySettings)) {
            try {
              await businessSmtpSender(deliverySettings, buildTeamInviteMessage(deliverySettings, member, user, req));
              deliveryStatus = "sent";
              deliveryMessage = `Sub-user access email sent to ${member.email}. They must log in with this same email address.`;
            } catch (deliveryError) {
              deliveryStatus = "failed";
              deliveryMessage = publicSmtpErrorMessage(deliveryError, "send sub-user access email");
            }
          }
          member = await api.updateTeamMember(user, member.id, {
            workspaceOwnerUserId: body.workspaceOwnerUserId || member.ownerUserId || null,
            inviteDeliveryStatus: deliveryStatus,
            inviteDeliveryMessage: deliveryMessage,
            inviteSentAt: deliveryStatus === "sent" ? new Date().toISOString() : member.inviteSentAt,
          }, { previewPlan });
          try {
            await api.recordBusinessEmailDelivery(user, {
              workspaceOwnerUserId: body.workspaceOwnerUserId || member.ownerUserId || null,
              companyId: body.companyId || member.companyId || null,
              status: deliveryStatus,
              message: deliveryMessage,
              recipient: member.email,
              action: "sub_user_access_email_retry",
            }, { previewPlan, permission: "manageTeam" });
          } catch (error) {
            throw error;
          }
          await recordBusinessAudit(user, {
            ownerUserId: body.workspaceOwnerUserId || member.ownerUserId || user.id,
            companyId: body.companyId || member.companyId || null,
            category: "smtp",
            action: "smtp.sub_user_access_email_retry",
            outcome: deliveryStatus,
            targetType: "team_member",
            targetId: member.id,
            targetLabel: member.email,
            message: deliveryMessage,
            metadata: { recipient: member.email, deliveryStatus },
          }, { previewPlan }, "business-team-delivery-retry-audit");
          result = {
            ...member,
            deliveryStatus,
            deliveryMessage,
            deliveryRecipient: member.email,
          };
        } else if (retryType === "approval") {
          api.requireBusinessWorkspaceAccess(user, workspaceOptions, "approvals");
          const approval = api.listApprovalRequests(user, workspaceOptions).find((entry) => entry.id === targetId);
          if (!approval) {
            sendJson(res, 404, { error: "Approval request not found" });
            return;
          }
          const notification = await sendBusinessApprovalNotification(api, user, approval, body, { previewPlan }, body.action || "created", businessSmtpSender);
          await recordBusinessAudit(user, {
            ownerUserId: body.workspaceOwnerUserId || approval.ownerUserId || user.id,
            companyId: body.companyId || approval.companyId || null,
            category: "smtp",
            action: "smtp.approval_notification_retry",
            outcome: notification.notificationStatus || "not_configured",
            targetType: "approval_request",
            targetId: approval.id,
            targetLabel: approval.documentNumber,
            message: notification.notificationMessage || "",
            metadata: { recipient: notification.notificationRecipient || "" },
          }, { previewPlan }, "business-approval-notification-retry-audit");
          result = {
            ...notification,
            deliveryStatus: notification.notificationStatus,
            deliveryMessage: notification.notificationMessage,
            deliveryRecipient: notification.notificationRecipient,
          };
        } else if (retryType === "compliance") {
          api.requireBusinessWorkspaceAccess(user, workspaceOptions, "compliance");
          const compliance = api.getBusinessComplianceDashboard(user, workspaceOptions);
          const task = (compliance.complianceTasks || []).find((entry) => entry.id === targetId);
          if (!task) {
            sendJson(res, 404, { error: "Compliance task not found" });
            return;
          }
          const deliverySettings = api.getBusinessEmailDeliverySettings(user, workspaceOptions);
          const recipient = String(body.recipient || deliverySettings.replyToEmail || deliverySettings.fromEmail || user.email || "").trim();
          let deliveryStatus = "not_configured";
          let deliveryMessage = smtpNotConfiguredMessage("send compliance reminders");
          if (businessSmtpReady(deliverySettings)) {
            try {
              await businessSmtpSender(deliverySettings, buildComplianceReminderMessage(deliverySettings, task, recipient));
              deliveryStatus = "sent";
              deliveryMessage = `Compliance reminder sent to ${recipient}`;
            } catch (deliveryError) {
              deliveryStatus = "failed";
              deliveryMessage = publicSmtpErrorMessage(deliveryError, "send compliance reminder");
            }
          }
          const updatedTask = await api.recordComplianceReminderDelivery(user, task.id, {
            companyId: body.companyId || null,
            workspaceOwnerUserId: body.workspaceOwnerUserId || null,
            to: recipient,
            status: deliveryStatus,
            message: deliveryMessage,
          }, { previewPlan });
          try {
            await api.recordBusinessEmailDelivery(user, {
              workspaceOwnerUserId: body.workspaceOwnerUserId || null,
              companyId: body.companyId || null,
              status: deliveryStatus,
              message: deliveryMessage,
              recipient,
              action: "compliance_reminder_retry",
            }, { previewPlan, permission: "compliance" });
          } catch (error) {
            throw error;
          }
          await recordBusinessAudit(user, {
            ownerUserId: body.workspaceOwnerUserId || user.id,
            companyId: body.companyId || null,
            category: "smtp",
            action: "smtp.compliance_reminder_retry",
            outcome: deliveryStatus,
            targetType: "compliance_task",
            targetId: task.id,
            targetLabel: task.complianceName || task.id,
            message: deliveryMessage,
            metadata: { recipient },
          }, { previewPlan }, "business-compliance-reminder-retry-audit");
          result = {
            ...updatedTask,
            deliveryStatus,
            deliveryMessage,
            deliveryRecipient: recipient,
          };
        } else if (retryType === "gateway") {
          api.requireBusinessWorkspaceAccess(user, workspaceOptions, "manageSettings");
          result = await sendBusinessOperationalEmail(api, user, body, { previewPlan }, businessSmtpSender, {
            auditRecorder: recordBusinessAudit,
            deliveryAction: "gateway_attention",
            actionPhrase: "send gateway attention notice",
            targetType: "business_settings",
            targetId: targetId || "",
            targetLabel: "Business Razorpay Gateway",
            messageBuilder: (deliverySettings) => buildGatewayAttentionMessage(deliverySettings, user, body.reason || ""),
            successMessage: "Gateway attention notice sent.",
          });
        } else {
          sendJson(res, 400, { error: "Choose a valid notification retry type." });
          return;
        }

        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-notification-retry");
        sendJson(res, result?.deliveryStatus === "failed" ? 400 : 200, {
          ...result,
          retryType,
          targetId,
          businessWorkspaceSync,
        });
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/settings" && req.method === "GET") {
      try {
        sendJson(res, 200, await api.getBusinessSettings(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          companyId: url.searchParams.get("companyId") || null,
        }));
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/settings" && req.method === "PATCH") {
      try {
        const body = await readBody(req);
        const settings = await api.updateBusinessSettings(user, body, { previewPlan });
        if (body.emailSettings) {
          await recordBusinessAudit(user, {
            ownerUserId: body.workspaceOwnerUserId || user.id,
            companyId: body.companyId || null,
            category: "smtp",
            action: "settings.email_saved",
            outcome: "success",
            targetType: "business_settings",
            targetId: settings.id,
            message: "Business email settings were saved.",
            metadata: {
              smtpHost: body.emailSettings.smtpHost,
              smtpPort: body.emailSettings.smtpPort,
              fromEmail: body.emailSettings.fromEmail,
              smtpPassConfigured: Boolean(settings.emailSettings?.smtpPassConfigured),
            },
          }, { previewPlan }, "business-settings-email-audit");
        }
        if (body.paymentSettings) {
          await recordBusinessAudit(user, {
            ownerUserId: body.workspaceOwnerUserId || user.id,
            companyId: body.companyId || null,
            category: "gateway",
            action: "settings.gateway_saved",
            outcome: "success",
            targetType: "business_settings",
            targetId: settings.id,
            message: "Business Razorpay gateway settings were saved.",
            metadata: {
              keyId: body.paymentSettings.keyId,
              paymentLinkEnabled: body.paymentSettings.paymentLinkEnabled,
              keySecretConfigured: Boolean(settings.paymentSettings?.keySecretConfigured),
              webhookSecretConfigured: Boolean(settings.paymentSettings?.webhookSecretConfigured),
            },
          }, { previewPlan }, "business-settings-gateway-audit");
        }
        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-settings-update");
        sendJson(res, 200, { ...settings, businessWorkspaceSync });
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/settings/email/test" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const validated = api.validateBusinessEmailSettings(user, body, { previewPlan });
        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-email-validation");
        const status = validated.emailSettings?.lastTestStatus || "ready";
        if (body.sendTestEmail && status === "ready") {
          const deliverySettings = api.getBusinessEmailDeliverySettings(user, {
            previewPlan,
            workspaceOwnerUserId: body.workspaceOwnerUserId || null,
            companyId: body.companyId || null,
          });
          const recipient = String(
            body.testRecipient
            || deliverySettings.replyToEmail
            || deliverySettings.fromEmail
            || user.email
            || "",
          ).trim();
          try {
            await businessSmtpSender(deliverySettings, {
              to: recipient,
              subject: "EazInvoice SMTP test email",
              text: `Hi,\n\nThis is a test email from EazInvoice Business Workspace for ${deliverySettings.senderName || user.name || "your business"}.\n\nIf you received this, SMTP delivery is working.\n\nEazInvoice`,
            });
            const emailDelivery = await api.recordBusinessEmailDelivery(user, {
              workspaceOwnerUserId: body.workspaceOwnerUserId || null,
              companyId: body.companyId || null,
              status: "sent",
              message: `Test email sent to ${recipient}`,
              recipient,
              action: "smtp_test",
            }, { previewPlan });
            await recordBusinessAudit(user, {
              ownerUserId: body.workspaceOwnerUserId || user.id,
              companyId: body.companyId || null,
              category: "smtp",
              action: "smtp.test_email",
              outcome: "sent",
              targetType: "email",
              targetLabel: recipient,
              message: `SMTP test email sent to ${recipient}.`,
              metadata: { recipient, status: "sent" },
            }, { previewPlan }, "business-smtp-test-sent-audit");
            sendJson(res, 200, {
              ...emailDelivery,
              businessWorkspaceSync,
              emailSettings: {
                ...emailDelivery.emailSettings,
                lastDeliveryStatus: "sent",
                lastDeliveryMessage: `Test email sent to ${recipient}`,
              },
            });
          } catch (deliveryError) {
            const deliveryMessage = publicSmtpErrorMessage(deliveryError, "send SMTP test email");
            const emailDelivery = await api.recordBusinessEmailDelivery(user, {
              workspaceOwnerUserId: body.workspaceOwnerUserId || null,
              companyId: body.companyId || null,
              status: "failed",
              message: deliveryMessage,
              recipient,
              action: "smtp_test",
            }, { previewPlan });
            await recordBusinessAudit(user, {
              ownerUserId: body.workspaceOwnerUserId || user.id,
              companyId: body.companyId || null,
              category: "smtp",
              action: "smtp.test_email",
              outcome: "failed",
              targetType: "email",
              targetLabel: recipient,
              message: deliveryMessage,
              metadata: { recipient, status: "failed" },
            }, { previewPlan }, "business-smtp-test-failed-audit");
            sendJson(res, 400, {
              error: deliveryMessage,
              businessWorkspaceSync,
              emailSettings: {
                ...emailDelivery.emailSettings,
                lastDeliveryStatus: "failed",
                lastDeliveryMessage: deliveryMessage,
              },
            });
          }
          return;
        }
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || user.id,
          companyId: body.companyId || null,
          category: "smtp",
          action: "smtp.validate",
          outcome: status === "ready" ? "success" : "failed",
          targetType: "business_settings",
          targetId: validated.id || "",
          message: status === "ready" ? "SMTP settings passed validation." : (validated.emailSettings?.lastTestMessage || "SMTP settings validation failed."),
          metadata: { status },
        }, { previewPlan }, "business-smtp-validation-audit");
        sendJson(res, 200, { ...validated, businessWorkspaceSync });
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/compliance-dashboard" && req.method === "GET") {
      try {
        sendJson(res, 200, api.getBusinessComplianceDashboard(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          companyId: url.searchParams.get("companyId") || null,
        }));
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/business/compliance-tasks/") && url.pathname.endsWith("/reminder") && req.method === "POST") {
      try {
        const taskId = decodeURIComponent(url.pathname.split("/")[3] || "");
        const body = await readBody(req);
        const compliance = api.getBusinessComplianceDashboard(user, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          companyId: body.companyId || null,
        });
        const task = (compliance.complianceTasks || []).find((entry) => entry.id === taskId);
        if (!task) {
          sendJson(res, 404, { error: "Compliance task not found" });
          return;
        }
        if (task.reminderEnabled === false) {
          sendJson(res, 400, { error: "Reminder is disabled for this compliance task." });
          return;
        }
        const deliverySettings = api.getBusinessEmailDeliverySettings(user, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          companyId: body.companyId || null,
        });
        const recipient = String(
          body.recipient
          || deliverySettings.replyToEmail
          || deliverySettings.fromEmail
          || user.email
          || "",
        ).trim();
        if (!businessSmtpReady(deliverySettings)) {
          try {
            await api.recordBusinessEmailDelivery(user, {
              workspaceOwnerUserId: body.workspaceOwnerUserId || null,
              companyId: body.companyId || null,
              status: "not_configured",
              message: smtpNotConfiguredMessage("send compliance reminders"),
              recipient,
              action: "compliance_reminder",
            }, { previewPlan, permission: "compliance" });
          } catch (error) {
            throw error;
          }
          await recordBusinessAudit(user, {
            ownerUserId: body.workspaceOwnerUserId || user.id,
            companyId: body.companyId || null,
            category: "smtp",
            action: "smtp.compliance_reminder",
            outcome: "not_configured",
            targetType: "compliance_task",
            targetId: taskId,
            targetLabel: task.complianceName || taskId,
            message: smtpNotConfiguredMessage("send compliance reminders"),
            metadata: { recipient },
          }, { previewPlan }, "business-compliance-reminder-not-configured-audit");
          sendJson(res, 400, {
            error: "Configure and validate Business SMTP settings before sending compliance reminders.",
            deliveryStatus: "not_configured",
            deliveryMessage: smtpNotConfiguredMessage("send compliance reminders"),
          });
          return;
        }
        try {
          await businessSmtpSender(deliverySettings, buildComplianceReminderMessage(deliverySettings, task, recipient));
          const updatedTask = await api.recordComplianceReminderDelivery(user, taskId, {
            companyId: body.companyId || null,
            workspaceOwnerUserId: body.workspaceOwnerUserId || null,
            to: recipient,
            status: "sent",
            message: `Reminder sent to ${recipient}`,
          }, { previewPlan });
          try {
            await api.recordBusinessEmailDelivery(user, {
              workspaceOwnerUserId: body.workspaceOwnerUserId || null,
              companyId: body.companyId || null,
              status: "sent",
              message: `Reminder sent to ${recipient}`,
              recipient,
              action: "compliance_reminder",
            }, { previewPlan, permission: "compliance" });
          } catch (error) {
            throw error;
          }
          await recordBusinessAudit(user, {
            ownerUserId: body.workspaceOwnerUserId || user.id,
            companyId: body.companyId || null,
            category: "smtp",
            action: "smtp.compliance_reminder",
            outcome: "sent",
            targetType: "compliance_task",
            targetId: taskId,
            targetLabel: task.complianceName || taskId,
            message: `Compliance reminder sent to ${recipient}.`,
            metadata: { recipient },
          }, { previewPlan }, "business-compliance-reminder-sent-audit");
          const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-compliance-reminder-sent");
          sendJson(res, 200, {
            ...updatedTask,
            deliveryStatus: "sent",
            deliveryMessage: `Compliance reminder sent to ${recipient}`,
            businessWorkspaceSync,
          });
        } catch (deliveryError) {
          const deliveryMessage = publicSmtpErrorMessage(deliveryError, "send compliance reminder");
          const updatedTask = await api.recordComplianceReminderDelivery(user, taskId, {
            companyId: body.companyId || null,
            workspaceOwnerUserId: body.workspaceOwnerUserId || null,
            to: recipient,
            status: "failed",
            message: deliveryMessage,
          }, { previewPlan });
          try {
            await api.recordBusinessEmailDelivery(user, {
              workspaceOwnerUserId: body.workspaceOwnerUserId || null,
              companyId: body.companyId || null,
              status: "failed",
              message: deliveryMessage,
              recipient,
              action: "compliance_reminder",
            }, { previewPlan, permission: "compliance" });
          } catch (error) {
            throw error;
          }
          await recordBusinessAudit(user, {
            ownerUserId: body.workspaceOwnerUserId || user.id,
            companyId: body.companyId || null,
            category: "smtp",
            action: "smtp.compliance_reminder",
            outcome: "failed",
            targetType: "compliance_task",
            targetId: taskId,
            targetLabel: task.complianceName || taskId,
            message: deliveryMessage,
            metadata: { recipient },
          }, { previewPlan }, "business-compliance-reminder-failed-audit");
          const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-compliance-reminder-failed");
          sendJson(res, 400, {
            error: deliveryMessage,
            ...updatedTask,
            deliveryStatus: "failed",
            deliveryMessage,
            businessWorkspaceSync,
          });
        }
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }
    if (url.pathname.startsWith("/business/compliance-tasks/") && req.method === "PATCH") {
      try {
        const taskId = decodeURIComponent(url.pathname.split("/").pop() || "");
        const body = await readBody(req);
        const task = await api.updateComplianceTask(user, taskId, body, { previewPlan });
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || user.id,
          companyId: body.companyId || null,
          category: "compliance",
          action: "compliance.task_updated",
          outcome: "success",
          targetType: "compliance_task",
          targetId: taskId,
          targetLabel: task.complianceName || taskId,
          message: `Compliance task updated to ${task.status || "updated"}.`,
          metadata: { status: task.status, dueDate: task.dueDate },
        }, { previewPlan }, "business-compliance-task-update-audit");
        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-compliance-task-update");
        sendJson(res, 200, { ...task, businessWorkspaceSync });
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 404, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/team" && req.method === "POST") {
      try {
        const body = await readBody(req);
        let member = await api.createTeamMember(user, body, { previewPlan });
        let deliveryStatus = member.inviteDeliveryStatus || "queued";
        let deliveryMessage = smtpNotConfiguredMessage("send the sub-user access email");
        try {
          const deliverySettings = api.getBusinessEmailDeliverySettings(user, {
            previewPlan,
            workspaceOwnerUserId: body.workspaceOwnerUserId || null,
            companyId: body.companyId || null,
          });
          if (businessSmtpReady(deliverySettings)) {
            await businessSmtpSender(deliverySettings, buildTeamInviteMessage(deliverySettings, member, user, req));
            deliveryStatus = "sent";
            deliveryMessage = `Sub-user access email sent to ${member.email}. They must log in with this same email address.`;
            member = await api.updateTeamMember(user, member.id, {
              inviteDeliveryStatus: deliveryStatus,
              inviteDeliveryMessage: deliveryMessage,
              inviteSentAt: new Date().toISOString(),
            }, { previewPlan });
          } else {
            deliveryStatus = "not_configured";
            member = await api.updateTeamMember(user, member.id, {
              inviteDeliveryStatus: deliveryStatus,
              inviteDeliveryMessage: deliveryMessage,
            }, { previewPlan });
          }
        } catch (deliveryError) {
          deliveryStatus = "failed";
          deliveryMessage = publicSmtpErrorMessage(deliveryError, "send sub-user access email");
          member = await api.updateTeamMember(user, member.id, {
            inviteDeliveryStatus: deliveryStatus,
            inviteDeliveryMessage: deliveryMessage,
          }, { previewPlan });
        }
        try {
          await api.recordBusinessEmailDelivery(user, {
            workspaceOwnerUserId: body.workspaceOwnerUserId || member.ownerUserId || null,
            companyId: body.companyId || member.companyId || null,
            status: deliveryStatus,
            message: deliveryMessage,
            recipient: member.email,
            action: "sub_user_access_email",
          }, { previewPlan, permission: "manageTeam" });
        } catch (error) {
          throw error;
        }
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || user.id,
          companyId: body.companyId || null,
          category: "team",
          action: "team.sub_user_created",
          outcome: "success",
          targetType: "team_member",
          targetId: member.id,
          targetLabel: member.email,
          message: `${member.role || "viewer"} access was created for ${member.email}.`,
          metadata: { role: member.role, status: member.status },
        }, { previewPlan }, "business-team-created-audit");
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || user.id,
          companyId: body.companyId || null,
          category: "smtp",
          action: "smtp.sub_user_access_email",
          outcome: deliveryStatus,
          targetType: "team_member",
          targetId: member.id,
          targetLabel: member.email,
          message: deliveryMessage,
          metadata: { recipient: member.email, deliveryStatus },
        }, { previewPlan }, "business-team-delivery-audit");
        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-team-invite");
        sendJson(res, 201, {
          ...member,
          inviteDeliveryStatus: deliveryStatus,
          inviteDeliveryMessage: deliveryMessage,
          businessWorkspaceSync,
        });
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/business/team/") && req.method === "PATCH") {
      try {
        const id = url.pathname.split("/")[3];
        const body = await readBody(req);
        const member = await api.updateTeamMember(user, id, body, { previewPlan });
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || member.ownerUserId || user.id,
          companyId: body.companyId || member.companyId || null,
          category: "team",
          action: "team.member_updated",
          outcome: "success",
          targetType: "team_member",
          targetId: member.id,
          targetLabel: member.email,
          message: `Sub-user access updated for ${member.email}.`,
          metadata: { role: member.role, status: member.status },
        }, { previewPlan }, "business-team-update-audit");
        if (body.role || body.status) {
          const notice = await sendBusinessOperationalEmail(api, user, body, { previewPlan }, businessSmtpSender, {
            auditRecorder: recordBusinessAudit,
            deliveryAction: "team_action_notice",
            actionPhrase: "send team action notice",
            recipient: member.email,
            ownerUserId: member.ownerUserId,
            companyId: member.companyId || body.companyId || null,
            targetType: "team_member",
            targetId: member.id,
            targetLabel: member.email,
            messageBuilder: (deliverySettings) => buildTeamActionMessage(deliverySettings, member, "updated"),
            successMessage: `Team action notice sent to ${member.email}.`,
          });
          member.lastActionNoticeStatus = notice.deliveryStatus;
          member.lastActionNoticeMessage = notice.deliveryMessage;
        }
        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-team-update");
        sendJson(res, 200, { ...member, businessWorkspaceSync });
      } catch (error) {
        const status = /business/i.test(error.message) ? 402 : /not found/i.test(error.message) ? 404 : 400;
        sendJson(res, status, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/team/accept" && req.method === "POST") {
      sendJson(res, 410, {
        error: "Invite links are disabled. Ask the Business owner to create sub-user access for your email, then log in with that email.",
      });
      return;
    }

    if (url.pathname === "/business/approvals" && req.method === "GET") {
      try {
        sendJson(res, 200, api.listApprovalRequests(user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        }));
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/approvals" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const approval = await api.createApprovalRequest(user, body, { previewPlan });
        const notification = await sendBusinessApprovalNotification(api, user, approval, body, { previewPlan }, "created", businessSmtpSender);
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || approval.ownerUserId || user.id,
          companyId: body.companyId || approval.companyId || null,
          category: "approval",
          action: "approval.request_created",
          outcome: "success",
          targetType: "approval_request",
          targetId: approval.id,
          targetLabel: approval.documentNumber,
          message: `Approval requested for ${approval.documentNumber || "a document"}.`,
          metadata: { documentType: approval.documentType, notificationStatus: notification.notificationStatus },
        }, { previewPlan }, "business-approval-create-audit");
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || approval.ownerUserId || user.id,
          companyId: body.companyId || approval.companyId || null,
          category: "smtp",
          action: "smtp.approval_notification",
          outcome: notification.notificationStatus || "not_configured",
          targetType: "approval_request",
          targetId: approval.id,
          targetLabel: approval.documentNumber,
          message: notification.notificationMessage || "",
          metadata: { recipient: notification.notificationRecipient || "" },
        }, { previewPlan }, "business-approval-notification-audit");
        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-approval-create");
        sendJson(res, 201, { ...approval, ...notification, businessWorkspaceSync });
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/business/approvals/") && req.method === "PATCH") {
      try {
        const id = url.pathname.split("/")[3];
        const body = await readBody(req);
        const approval = await api.decideApprovalRequest(user, id, body, { previewPlan });
        const notification = await sendBusinessApprovalNotification(api, user, approval, body, { previewPlan }, "decision", businessSmtpSender);
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || approval.ownerUserId || user.id,
          companyId: body.companyId || approval.companyId || null,
          category: "approval",
          action: "approval.request_decided",
          outcome: "success",
          targetType: "approval_request",
          targetId: approval.id,
          targetLabel: approval.documentNumber,
          message: `Approval request ${approval.status || "updated"} for ${approval.documentNumber || "a document"}.`,
          metadata: { status: approval.status, notificationStatus: notification.notificationStatus },
        }, { previewPlan }, "business-approval-decision-audit");
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || approval.ownerUserId || user.id,
          companyId: body.companyId || approval.companyId || null,
          category: "smtp",
          action: "smtp.approval_notification",
          outcome: notification.notificationStatus || "not_configured",
          targetType: "approval_request",
          targetId: approval.id,
          targetLabel: approval.documentNumber,
          message: notification.notificationMessage || "",
          metadata: { recipient: notification.notificationRecipient || "" },
        }, { previewPlan }, "business-approval-decision-notification-audit");
        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-approval-decision");
        sendJson(res, 200, { ...approval, ...notification, businessWorkspaceSync });
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 404, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/api-keys" && req.method === "GET") {
      try {
      sendJson(res, 200, api.listApiKeys(user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      }));
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/business/api-keys" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const apiKey = await api.createApiKey(user, body, { previewPlan, businessId: body.businessId || null });
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || apiKey.ownerUserId || user.id,
          businessId: body.businessId || apiKey.businessId || null,
          companyId: body.companyId || apiKey.companyId || null,
          category: "api_key",
          action: "api_key.created",
          outcome: "success",
          targetType: "api_key",
          targetId: apiKey.id,
          targetLabel: apiKey.label,
          message: `API key created for ${apiKey.label}.`,
          metadata: {
            scopes: apiKey.scopes,
            apiKeyId: apiKey.id,
            status: apiKey.status,
          },
        }, { previewPlan }, "business-api-key-create-audit");
        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-api-key-create");
        sendJson(res, 201, { ...apiKey, businessWorkspaceSync });
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/business/api-keys/") && req.method === "DELETE") {
      try {
        const id = url.pathname.split("/")[3];
        const apiKey = await api.revokeApiKey(user, id, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        });
        await recordBusinessAudit(user, {
          ownerUserId: url.searchParams.get("workspaceOwnerUserId") || apiKey.ownerUserId || user.id,
          businessId: url.searchParams.get("businessId") || apiKey.businessId || null,
          companyId: apiKey.companyId || null,
          category: "api_key",
          action: "api_key.revoked",
          outcome: "success",
          targetType: "api_key",
          targetId: apiKey.id,
          targetLabel: apiKey.label,
          message: `API key revoked for ${apiKey.label}.`,
          metadata: { apiKeyId: apiKey.id, status: apiKey.status },
        }, { previewPlan }, "business-api-key-revoke-audit");
        const businessWorkspaceSync = await syncBusinessWorkspaceRows("business-api-key-revoke");
        sendJson(res, 200, { ...apiKey, businessWorkspaceSync });
      } catch (error) {
        sendJson(res, /business/i.test(error.message) ? 402 : 404, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/ai/usage" && req.method === "GET") {
      try {
        sendJson(res, 200, api.getAiUsageSummary(user, {
          previewPlan,
          month: url.searchParams.get("month") || "",
        }));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/admin/ai-usage" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      try {
        sendJson(res, 200, api.getAdminAiUsageSummary(user, {
          month: url.searchParams.get("month") || "",
        }));
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/ai/command" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, await api.runAiCommandAsync(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        }));
      } catch (error) {
        const status = /pro|business|ai/i.test(error.message) ? 402 : 400;
        sendJson(res, status, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/ai-agent/command" && req.method === "POST") {
      try {
        const body = await readBody(req);
        sendJson(res, 201, await api.runAiAgentCommand(user, body, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }));
      } catch (error) {
        const status = /available on Pro and Business|monthly AI command limit/i.test(error.message)
          ? 402
          : /forbidden|access denied|team role|cannot bypass/i.test(error.message)
            ? 403
            : 400;
        sendJson(res, status, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/admin/recurring/run" && req.method === "POST") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const body = await readBody(req).catch(() => ({}));
      const result = await api.runRecurringInvoiceSchedulerForAllUsers({
        targetDate: body.targetDate,
        maxPerTemplate: body.maxPerTemplate,
      });
      const reportSync = await syncSchedulerInvoiceReportRows(result, "admin-recurring-scheduler");
      sendJson(res, 201, { ...result, reportSync });
      return;
    }

    if (url.pathname === "/admin/recurring/status" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      sendJson(res, 200, {
        enabled: String(process.env.RECURRING_SCHEDULER_ENABLED || "").toLowerCase() === "true",
        intervalHours: Number(process.env.RECURRING_SCHEDULER_INTERVAL_HOURS || 24),
        maxPerTemplate: Number(process.env.RECURRING_SCHEDULER_MAX_PER_TEMPLATE || 12),
        timezone: "UTC date-only",
        note: "Recurring draft generation is idempotent and only processes active paid users whose plan includes recurringInvoices.",
      });
      return;
    }

    if (url.pathname === "/admin/business-notifications/run" && req.method === "POST") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const body = await readBody(req).catch(() => ({}));
      const result = await runBusinessNotificationAutomation({
        targetDate: body.targetDate,
        approvalAgeDays: body.approvalAgeDays,
        maxPerWorkspace: body.maxPerWorkspace,
        includeDigest: body.includeDigest,
        force: body.force,
        previewPlan: body.previewPlan || "",
      });
      sendJson(res, 201, result);
      return;
    }

    if (url.pathname === "/admin/business-notifications/status" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      sendJson(res, 200, {
        enabled: String(process.env.BUSINESS_NOTIFICATION_SCHEDULER_ENABLED || "").toLowerCase() === "true",
        intervalHours: Math.max(1, Number(process.env.BUSINESS_NOTIFICATION_SCHEDULER_INTERVAL_HOURS || 24)),
        approvalAgeDays: Math.max(0, Number(process.env.BUSINESS_NOTIFICATION_APPROVAL_AGE_DAYS || 2)),
        maxPerWorkspace: Math.max(1, Number(process.env.BUSINESS_NOTIFICATION_MAX_PER_WORKSPACE || 8)),
        digestEnabled: String(process.env.BUSINESS_NOTIFICATION_DIGEST_ENABLED || "").toLowerCase() === "true",
        timezone: "UTC date-only",
        note: "Business notification automation is idempotent per workspace, notice type, target, and date.",
      });
      return;
    }

    if (url.pathname === "/admin/payment-recovery" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      sendJson(res, 200, api.listProviderRecoveryEvents({ status: url.searchParams.get("status") || "" }));
      return;
    }

    if (url.pathname.startsWith("/admin/payment-recovery/") && url.pathname.endsWith("/retry") && req.method === "POST") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      const parts = url.pathname.split("/");
      const eventId = decodeURIComponent(parts[3] || "");
      const event = api.getProviderRecoveryEvent(eventId);
      if (!event) {
        sendJson(res, 404, { error: "Provider recovery event not found" });
        return;
      }
      if (!["received", "retryable_failure", "manual_review"].includes(event.processingStatus)) {
        sendJson(res, 409, { error: "Provider recovery event is not eligible for operator retry." });
        return;
      }
      const result = await server.eazinvoiceProcessProviderRecoveryEvent(eventId);
      sendJson(res, 200, { event: result?.event || null, retried: true });
      return;
    }

    if (url.pathname === "/subscriptions" && req.method === "GET") {
      if (!isConfiguredAdminUser(user)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
      }
      sendJson(res, 200, api.listSubscriptions());
      return;
    }

    if (url.pathname === "/invoices" && req.method === "GET") {
      sendJson(res, 200, await api.listInvoices(user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
        archived: url.searchParams.get("archived") || "",
        includeArchived: url.searchParams.get("includeArchived") === "true",
      }));
      return;
    }

    if (url.pathname === "/payments" && req.method === "GET") {
      sendJson(res, 200, await api.listPayments(user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      }));
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/payment-requests/reissue") && req.method === "POST") {
      try {
        const parts = url.pathname.split("/");
        const invoiceId = decodeURIComponent(parts[2] || "");
        const body = await readBody(req).catch(() => ({}));
        const result = await api.reissuePaymentRequest(invoiceId, body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!result) {
          sendJson(res, 404, { error: "Invoice not found" });
          return;
        }
        sendJson(res, result.idempotentReplay ? 200 : 201, result);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/payment-requests" && req.method === "GET") {
      sendJson(res, 200, api.listPaymentRequests(user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
        invoiceId: url.searchParams.get("invoiceId") || null,
        status: url.searchParams.get("status") || null,
      }));
      return;
    }

    if (url.pathname === "/payment-requests" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const result = await api.createPaymentRequest(body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!result) {
          sendJson(res, 404, { error: "Invoice not found" });
          return;
        }
        sendJson(res, 201, result);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/payment-requests/") && url.pathname.endsWith("/provider-intent") && req.method === "POST") {
      const id = decodeURIComponent(url.pathname.split("/")[2] || "");
      let started = false;
      let providerCreated = false;
      try {
        const current = api.getPaymentRequest(id, user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        });
        if (!current) {
          sendJson(res, 404, { error: "Payment request not found" });
          return;
        }
        const credentials = api.resolveBusinessRazorpayCredentials(user, {
          businessId: current.businessId,
          companyId: current.companyId || null,
          permission: "writeRecords",
        });
        if (!["READY_TEST", "READY_LIVE"].includes(credentials.status)) {
          sendJson(res, 503, { error: "Business Razorpay merchant credentials are not ready for PaymentRequest collection." });
          return;
        }
        const options = {
          user,
          previewPlan,
          workspaceOwnerUserId: current.workspaceOwnerUserId,
          businessId: current.businessId,
        };
        const result = await api.beginPaymentRequestProviderIntent(id, user, options);
        if (!result) {
          sendJson(res, 404, { error: "Payment request not found" });
          return;
        }
        if (result.idempotentReplay) {
          sendJson(res, 200, { providerIntent: result.providerIntent, publicKeyId: credentials.keyId });
          return;
        }
        if (result.recoveryRequired) {
          let matches;
          try {
            matches = await listRazorpayOrdersByReceipt(result.providerIntent.receipt, credentials);
          } catch {
            await api.markPaymentRequestProviderIntentRecoveryRequired(id, user, { providerStatus: "recovery_lookup_unknown" }, options);
            sendJson(res, 409, { code: "PROVIDER_RECOVERY_REQUIRED", error: "Provider intent recovery is required before another order can be created." });
            return;
          }
          if (matches.length !== 1) {
            await api.markPaymentRequestProviderIntentRecoveryRequired(id, user, { providerStatus: matches.length ? "recovery_ambiguous" : "recovery_not_found" }, options);
            sendJson(res, 409, {
              code: matches.length ? "PROVIDER_RECOVERY_AMBIGUOUS" : "PROVIDER_RECOVERY_REQUIRED",
              error: matches.length ? "Multiple provider orders match this PaymentRequest; manual recovery is required." : "Provider intent recovery is required before another order can be created.",
            });
            return;
          }
          const recovered = await api.recoverPaymentRequestProviderIntent(id, user, {
            providerOrder: matches[0],
            providerOrderId: matches[0].id,
            mode: credentials.mode,
            merchantAccountId: credentials.merchantAccountId,
            credentialVersionId: credentials.credentialVersionId,
            providerStatus: matches[0].status || "created",
          }, options);
          if (recovered?.recoveryRequired) {
            sendJson(res, 409, { code: "PROVIDER_RECOVERY_REQUIRED", error: "Recovered provider evidence did not match this PaymentRequest." });
            return;
          }
          sendJson(res, 200, { providerIntent: recovered.providerIntent, publicKeyId: credentials.keyId, recovered: true });
          return;
        }
        started = true;
        const intent = result.providerIntent;
        const providerOrder = await razorpayRequest("/orders", {
          amount: Math.round(Number(intent.amount) * 100),
          currency: intent.currency,
          receipt: intent.receipt,
          notes: {
            eazinvoice_provider: "razorpay",
            paymentRequestId: current.id,
            invoiceId: current.invoiceId,
            businessId: current.businessId,
            workspaceOwnerUserId: current.workspaceOwnerUserId,
            receipt: intent.receipt,
          },
        }, credentials);
        if (!providerOrder?.id) throw new Error("Razorpay did not return a provider order identity.");
        providerCreated = true;
        const bound = await api.bindPaymentRequestProviderIntent(id, user, {
          providerOrderId: providerOrder.id,
          mode: credentials.mode,
          merchantAccountId: credentials.merchantAccountId,
          credentialVersionId: credentials.credentialVersionId,
          providerStatus: providerOrder.status || "created",
        }, options);
        sendJson(res, 201, { providerIntent: bound.providerIntent, publicKeyId: credentials.keyId });
      } catch (error) {
        if (started && (!providerCreated || error.providerOutcome !== "definite_failure")) {
          try {
            const recovery = providerCreated || error.providerOutcome !== "definite_failure";
            const recoveryInput = { providerStatus: recovery ? "unknown" : "failed" };
            if (recovery) await api.markPaymentRequestProviderIntentRecoveryRequired(id, user, recoveryInput, {
              previewPlan,
              businessId: url.searchParams.get("businessId") || null,
            });
            else await api.failPaymentRequestProviderIntent(id, user, recoveryInput, {
              previewPlan,
              businessId: url.searchParams.get("businessId") || null,
            });
          } catch {
            // Preserve the uncertain state; persistence failure remains visible to the caller.
          }
        }
        const recovery = providerCreated || error.providerOutcome !== "definite_failure";
        sendJson(res, recovery ? 409 : /not found/i.test(error.message) ? 404 : /credentials|ready/i.test(error.message) ? 503 : 502, {
          code: recovery ? "PROVIDER_RECOVERY_REQUIRED" : "PROVIDER_CREATION_FAILED",
          error: recovery ? "Provider outcome is uncertain; recovery is required before another order can be created." : "Razorpay definitively rejected provider-order creation.",
        });
      }
      return;
    }

    if (url.pathname.startsWith("/payment-requests/") && url.pathname.endsWith("/cancel") && req.method === "POST") {
      try {
        const parts = url.pathname.split("/");
        const id = decodeURIComponent(parts[2] || "");
        const body = await readBody(req).catch(() => ({}));
        const result = await api.cancelPaymentRequest(id, body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!result) {
          sendJson(res, 404, { error: "Payment request not found" });
          return;
        }
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/payment-requests/") && req.method === "GET") {
      try {
        const id = decodeURIComponent(url.pathname.split("/")[2] || "");
        const result = api.getPaymentRequest(id, user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
          businessId: url.searchParams.get("businessId") || null,
        });
        if (!result) {
          sendJson(res, 404, { error: "Payment request not found" });
          return;
        }
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/payment-allocations" && req.method === "GET") {
      sendJson(res, 200, await api.listPaymentAllocations(user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
        paymentId: url.searchParams.get("paymentId") || null,
        documentType: url.searchParams.get("documentType") || null,
        documentId: url.searchParams.get("documentId") || null,
        includeReversed: url.searchParams.get("includeReversed") === "true",
      }));
      return;
    }

    if (url.pathname === "/payment-allocations" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const result = await api.createPaymentAllocation(body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        sendJson(res, 201, result);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/payment-allocations/") && url.pathname.endsWith("/reverse") && req.method === "POST") {
      try {
        const parts = url.pathname.split("/");
        const id = decodeURIComponent(parts[2] || "");
        const body = await readBody(req).catch(() => ({}));
        const result = await api.reversePaymentAllocation(id, body, {
          user,
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        });
        if (!result) {
          sendJson(res, 404, { error: "Payment allocation not found" });
          return;
        }
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, knownRequestErrorStatus(error), { error: error.message });
      }
      return;
    }

    if (url.pathname === "/invoices" && req.method === "POST") {
      const body = sanitizeStandardInvoiceFeatures(api, user, previewPlan, await readBody(req));
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      }, "writeRecords");
      const planSummary = await resolvePlanSummary(api, workspace.owner, previewPlan, { ...options, businessId: workspace.businessId });
      try {
        const invoice = await api.createInvoice({
          ...body,
          ownerUserId: workspace.ownerUserId,
          businessId: workspace.businessId,
        }, { user, previewPlan, planLimits: planSummary.limits, workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
        const reportSync = await syncInvoiceReportRows(invoice, "invoice-create");
        sendJson(res, 201, { ...invoice, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/invoices/recurring/run" && req.method === "POST") {
      try {
        const body = await readBody(req).catch(() => ({}));
        const workspace = api.resolveRecordsWorkspaceAccess(user, {
          previewPlan,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        }, "writeRecords");
        const result = await api.runRecurringInvoiceScheduler(user, {
          previewPlan,
          workspaceOwnerUserId: workspace.ownerUserId,
          targetDate: body.targetDate,
          maxPerTemplate: body.maxPerTemplate,
        });
        const reportSync = [];
        for (const invoice of result.created || []) {
          reportSync.push({
            invoiceId: invoice.id,
            ...(await syncInvoiceReportRows(invoice, "recurring-invoice-draft")),
          });
        }
        sendJson(res, 201, { ...result, reportSync });
      } catch (error) {
        const status = /standard/i.test(error.message) ? 402 : 400;
        sendJson(res, status, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/finalize") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = sanitizeStandardInvoiceFeatures(api, user, previewPlan, await readBody(req).catch(() => ({})));
      const existing = await api.getInvoice(id, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || existing.ownerUserId || null,
        businessId: body.businessId || existing.businessId || null,
      }, "writeRecords");
      const planSummary = await resolvePlanSummary(api, workspace.owner, previewPlan, { ...options, businessId: workspace.businessId });
      const invoiceLimitKey = planSummary.plan === "free"
        ? (planSummary.verification?.authoritative ? "finalizedInvoicesPerMonth" : "finalizedInvoicesTotal")
        : "invoicesPerMonth";
      const entitlement = await resolveWriteEntitlement(api, workspace.owner, previewPlan, { ...options, businessId: workspace.businessId }, { [invoiceLimitKey]: 1 });
      try {
        const invoice = await api.finalizeInvoice(id, body, { user, previewPlan, planLimits: entitlement.limits, workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
        const reportSync = await syncInvoiceReportRows(invoice, "invoice-finalize");
        const archive = await archiveAuthoritativeBusinessDocumentPdf({
          api,
          documentService,
          pdfBytes: generateBusinessDocumentPdfBytes(invoice, "invoice"),
          kind: "invoice",
          record: invoice,
          user,
          businessId: workspace.businessId || invoice.businessId,
        });
        sendJson(res, 200, { ...invoice, reportSync, authoritativePdfArchive: archive });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/pdf") && req.method === "GET") {
      const id = url.pathname.split("/")[2];
      const invoice = await api.getInvoice(id, user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      });
      if (!invoice) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      sendDocumentPrintHtml(res, invoice, "invoice");
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/archived-pdf") && req.method === "GET") {
      const id = url.pathname.split("/")[2];
      const invoice = await api.getInvoice(id, user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      });
      if (!invoice) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      await sendArchivedBusinessDocumentPdf(res, user, invoice, "invoice");
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/archive") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req).catch(() => ({}));
      try {
        const invoice = await api.archiveInvoice(id, body, { user, previewPlan, workspaceOwnerUserId: body.workspaceOwnerUserId || null, businessId: body.businessId || null });
        if (!invoice) {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        const reportSync = await syncInvoiceReportRows(invoice, "invoice-archive");
        sendJson(res, 200, { ...invoice, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/restore") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req).catch(() => ({}));
      try {
        const invoice = await api.restoreInvoice(id, body, { user, previewPlan, workspaceOwnerUserId: body.workspaceOwnerUserId || null, businessId: body.businessId || null });
        if (!invoice) {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        const reportSync = await syncInvoiceReportRows(invoice, "invoice-restore");
        sendJson(res, 200, { ...invoice, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/whatsapp") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req).catch(() => ({}));
      const existing = await api.getInvoice(id, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      const entitlementOwner = existing.ownerUserId ? api.getUserById(existing.ownerUserId) : user;
      try {
        api.requireFeature(entitlementOwner, "whatsappShare", { previewPlan });
        sendJson(res, 200, {
          documentId: existing.id,
          documentNumber: existing.invoiceNumber,
          shareText: `Invoice ${existing.invoiceNumber || existing.id} from EazInvoice is ready. Please sign in to EazInvoice to view authorized document details.`,
          message: "WhatsApp sharing is ready for this saved invoice. Use the device share sheet or copy the prepared message.",
        });
      } catch (error) {
        sendJson(res, 402, { error: getFeatureRequirement("whatsappShare").message });
      }
      return;
    }

    if (url.pathname.startsWith("/invoices/") && req.method === "GET") {
      const id = url.pathname.split("/")[2];
      const invoice = api.getInvoice(id, user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      });
      if (!invoice) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      sendJson(res, 200, invoice);
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/payments") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req);
      const existing = await api.getInvoice(id, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      const canonicalBalance = Number(api.getInvoiceOutstandingAmount(id, user, {
        businessId: body.businessId || existing.businessId || null,
        workspaceOwnerUserId: body.workspaceOwnerUserId || existing.ownerUserId || null,
      }) ?? 0);
      const amount = Number(body.amount ?? canonicalBalance);
      if (!Number.isFinite(amount) || amount <= 0) {
        sendJson(res, 400, { error: "Enter a valid received amount" });
        return;
      }
      const balance = canonicalBalance;
      if (balance > 0 && amount > balance + 0.01) {
        sendJson(res, 400, { error: "Payment amount cannot be more than the pending invoice balance" });
        return;
      }
      try {
        const recorded = await api.recordInvoicePayment(id, {
          amount,
          currency: body.currency || existing.currency,
          mode: body.mode || "manual",
          reference: body.reference,
          notes: body.notes,
          paymentDate: body.paymentDate,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
          businessId: body.businessId || null,
        }, { user, previewPlan, workspaceOwnerUserId: body.workspaceOwnerUserId || null, businessId: body.businessId || null });
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || recorded.invoice.ownerUserId || user.id,
          businessId: body.businessId || recorded.invoice.businessId || null,
          companyId: recorded.invoice.companyId || null,
          category: "payment",
          action: "payment.invoice_recorded",
          outcome: "success",
          targetType: "invoice",
          targetId: recorded.invoice.id,
          targetLabel: recorded.invoice.invoiceNumber,
          message: `Invoice payment recorded for ${recorded.payment.currency} ${recorded.payment.amount}.`,
          metadata: {
            amount: recorded.payment.amount,
            currency: recorded.payment.currency,
            mode: recorded.payment.mode,
            reference: recorded.payment.reference,
            paymentStatus: recorded.invoice.paymentStatus,
          },
        }, { previewPlan }, "business-invoice-payment-audit");
        const reportSync = await syncInvoicePaymentReportRows(recorded);
        sendJson(res, 201, { ...recorded, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/payment-link") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req).catch(() => ({}));
      const existing = await api.getInvoice(id, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      const entitlementOwner = existing.ownerUserId ? api.getUserById(existing.ownerUserId) : user;
      if (!hasPaidEntitlement(api, entitlementOwner, previewPlan)) {
        sendJson(res, 402, { error: getFeatureRequirement("razorpayCollections").message });
        return;
      }
      try {
        const credentials = api.resolveBusinessRazorpayCredentials(user, {
          businessId: existing.businessId,
          companyId: existing.companyId || null,
          permission: "writeRecords",
        });
        if (!["READY_TEST", "READY_LIVE"].includes(credentials.status)) {
          sendJson(res, 503, { error: "Business Razorpay merchant credentials are not ready for Invoice collection." });
          return;
        }
        const invoice = await api.createInvoicePaymentLink(id, {
          gateway: body.gateway || "razorpay",
          url: body.url,
          workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        }, { user, previewPlan, workspaceOwnerUserId: body.workspaceOwnerUserId || null });
        await recordBusinessAudit(user, {
          ownerUserId: body.workspaceOwnerUserId || invoice.ownerUserId || user.id,
          companyId: invoice.companyId || null,
          category: "gateway",
          action: "gateway.invoice_payment_link_created",
          outcome: "success",
          targetType: "invoice",
          targetId: invoice.id,
          targetLabel: invoice.invoiceNumber,
          message: `Payment link created for invoice ${invoice.invoiceNumber || invoice.id}.`,
          metadata: { gateway: invoice.paymentGateway, amount: invoice.paymentLink?.amount, currency: invoice.paymentLink?.currency },
        }, { previewPlan }, "business-invoice-payment-link-audit");
        const reportSync = await syncInvoiceReportRows(invoice, "invoice-payment-link");
        sendJson(res, 201, { ...invoice, reportSync });
      } catch (error) {
        await sendBusinessOperationalEmail(api, user, body, { previewPlan }, businessSmtpSender, {
          auditRecorder: recordBusinessAudit,
          deliveryAction: "gateway_failure",
          actionPhrase: "send gateway failure notice",
          ownerUserId: body.workspaceOwnerUserId || existing.ownerUserId || user.id,
          companyId: existing.companyId || null,
          targetType: "invoice",
          targetId: existing.id,
          targetLabel: existing.invoiceNumber || existing.id,
          messageBuilder: (deliverySettings) => buildGatewayAttentionMessage(deliverySettings, user, `Payment link creation failed for invoice ${existing.invoiceNumber || existing.id}: ${error.message}`),
          successMessage: `Gateway failure notice sent for invoice ${existing.invoiceNumber || existing.id}.`,
        });
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/invoices/") && url.pathname.endsWith("/email") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req).catch(() => ({}));
      try {
        const result = await sendDocumentEmail(req, user, previewPlan, "invoice", id, body);
        sendJson(res, 200, result);
      } catch (error) {
        const message = error.message || "Could not email this invoice.";
        const status = error.statusCode || (/available on Standard|paid plans/i.test(message) ? 402 : /not found/i.test(message) ? 404 : 400);
        sendJson(res, status, { error: message });
      }
      return;
    }

    if (url.pathname.startsWith("/invoices/") && req.method === "PATCH") {
      const id = url.pathname.split("/")[2];
      const body = sanitizeStandardInvoiceFeatures(api, user, previewPlan, await readBody(req));
      const existing = await api.getInvoice(id, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || existing.ownerUserId || null,
      }, "writeRecords");
      const planSummary = await resolvePlanSummary(api, workspace.owner, previewPlan, { ...options, businessId: workspace.businessId });
      try {
        const invoice = await api.updateInvoice(id, body, { user, previewPlan, planLimits: planSummary.limits, workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
        const reportSync = await syncInvoiceReportRows(invoice, "invoice-update");
        sendJson(res, 200, { ...invoice, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/invoices/") && req.method === "DELETE") {
      const id = url.pathname.split("/")[2];
      try {
        const deleted = await api.deleteInvoice(id, user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        });
        if (!deleted) {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        const reportSync = await syncInvoiceReportRows(deleted, "invoice-delete");
        sendJson(res, 200, { ...deleted, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname === "/purchase-orders" && req.method === "GET") {
      sendJson(res, 200, api.listPurchaseOrders(user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      }));
      return;
    }

    if (url.pathname === "/purchase-orders" && req.method === "POST") {
      const body = await readBody(req);
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      }, "writeRecords");
      const planSummary = await resolvePlanSummary(api, workspace.owner, previewPlan, { ...options, businessId: workspace.businessId });
      try {
        const purchaseOrder = await api.createPurchaseOrder({
          ...body,
          ownerUserId: workspace.ownerUserId,
          businessId: workspace.businessId,
        }, { user, previewPlan, planLimits: planSummary.limits, workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
        const reportSync = await syncPurchaseOrderReportRows(purchaseOrder, "purchase-order-create");
        sendJson(res, 201, { ...purchaseOrder, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/issue") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req).catch(() => ({}));
      const existing = api.getPurchaseOrder(id, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
        businessId: body.businessId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || existing.ownerUserId || null,
        businessId: body.businessId || existing.businessId || null,
      }, "writeRecords");
      const planSummary = await resolvePlanSummary(api, workspace.owner, previewPlan, { ...options, businessId: workspace.businessId });
      const poLimitKey = planSummary.plan === "free"
        ? (planSummary.verification?.authoritative ? "finalizedPurchaseOrdersPerMonth" : "finalizedPurchaseOrdersTotal")
        : "invoicesPerMonth";
      const entitlement = await resolveWriteEntitlement(api, workspace.owner, previewPlan, { ...options, businessId: workspace.businessId }, { [poLimitKey]: 1 });
      try {
        const purchaseOrder = await api.issuePurchaseOrder(id, body, { user, previewPlan, planLimits: entitlement.limits, workspaceOwnerUserId: workspace.ownerUserId, businessId: workspace.businessId });
        const reportSync = await syncPurchaseOrderReportRows(purchaseOrder, "purchase-order-issue");
        const archive = await archiveAuthoritativeBusinessDocumentPdf({
          api,
          documentService,
          pdfBytes: generateBusinessDocumentPdfBytes(purchaseOrder, "purchase_order"),
          kind: "purchase_order",
          record: purchaseOrder,
          user,
          businessId: workspace.businessId || purchaseOrder.businessId,
        });
        sendJson(res, 200, { ...purchaseOrder, reportSync, authoritativePdfArchive: archive });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/pdf") && req.method === "GET") {
      const id = url.pathname.split("/")[2];
      const purchaseOrder = api.getPurchaseOrder(id, user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      });
      if (!purchaseOrder) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      sendDocumentPrintHtml(res, purchaseOrder, "purchase_order");
      return;
    }

    if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/archived-pdf") && req.method === "GET") {
      const id = url.pathname.split("/")[2];
      const purchaseOrder = api.getPurchaseOrder(id, user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      });
      if (!purchaseOrder) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      await sendArchivedBusinessDocumentPdf(res, user, purchaseOrder, "purchase_order");
      return;
    }

    if (url.pathname.startsWith("/purchase-orders/") && req.method === "GET") {
      const id = url.pathname.split("/")[2];
      const purchaseOrder = api.getPurchaseOrder(id, user, {
        previewPlan,
        workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        businessId: url.searchParams.get("businessId") || null,
      });
      if (!purchaseOrder) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      sendJson(res, 200, purchaseOrder);
      return;
    }

    if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/payments") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req);
      const existing = api.getPurchaseOrder(id, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || existing.ownerUserId || null,
        businessId: body.businessId || existing.businessId || null,
      }, "writeRecords");
      sendJson(res, 410, { error: "PO/WO payment recording is disabled. Use vendor bills for payables, or a controlled advance-payment workflow when it is formally implemented." });
      return;
    }

    if (url.pathname.startsWith("/purchase-orders/") && url.pathname.endsWith("/email") && req.method === "POST") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req).catch(() => ({}));
      try {
        const result = await sendDocumentEmail(req, user, previewPlan, "purchase_order", id, body);
        sendJson(res, 200, result);
      } catch (error) {
        const message = error.message || "Could not email this PO/WO.";
        const status = error.statusCode || (/available on Standard|paid plans/i.test(message) ? 402 : /not found/i.test(message) ? 404 : 400);
        sendJson(res, status, { error: message });
      }
      return;
    }

    if (url.pathname.startsWith("/purchase-orders/") && req.method === "PATCH") {
      const id = url.pathname.split("/")[2];
      const body = await readBody(req);
      const existing = api.getPurchaseOrder(id, user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || null,
      });
      if (!existing) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      const workspace = api.resolveRecordsWorkspaceAccess(user, {
        previewPlan,
        workspaceOwnerUserId: body.workspaceOwnerUserId || existing.ownerUserId || null,
      }, "writeRecords");
      const entitlement = await resolveWriteEntitlement(api, workspace.owner, previewPlan, options);
      try {
        const purchaseOrder = await api.updatePurchaseOrder(id, body, { user, previewPlan, planLimits: entitlement.limits, workspaceOwnerUserId: workspace.ownerUserId });
        const reportSync = await syncPurchaseOrderReportRows(purchaseOrder, "purchase-order-update");
        sendJson(res, 200, { ...purchaseOrder, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (url.pathname.startsWith("/purchase-orders/") && req.method === "DELETE") {
      const id = url.pathname.split("/")[2];
      try {
        const deleted = await api.deletePurchaseOrder(id, user, {
          previewPlan,
          workspaceOwnerUserId: url.searchParams.get("workspaceOwnerUserId") || null,
        });
        if (!deleted) {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
        const reportSync = await syncPurchaseOrderReportRows(deleted, "purchase-order-delete");
        sendJson(res, 200, { ...deleted, reportSync });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

      sendJson(res, 404, { error: "Not found" });
    } catch (error) {
      const status = knownRequestErrorStatus(error);
      if (status === 500) {
        console.error("Unhandled request error:", {
          method: req.method,
          url: req.url,
          message: error.message,
          stack: error.stack,
        });
      }
      if (!res.headersSent) {
        sendJson(res, status, {
          error: status === 500
            ? "EazInvoice could not complete this request. Please try again, and check Render logs if it repeats."
            : error.message,
        });
      } else {
        res.end();
      }
    }
  });
  server.eazinvoiceApi = api;
  server.eazinvoiceProcessProviderRecoveryEvent = processProviderRecoveryEvent;
  server.eazinvoiceRunBusinessNotifications = runBusinessNotificationAutomation;
  return server;
}

function setupRecurringScheduler(server) {
  const recurringEnabled = String(process.env.RECURRING_SCHEDULER_ENABLED || "").toLowerCase() === "true";
  if (recurringEnabled) {
    const intervalHours = Math.max(1, Number(process.env.RECURRING_SCHEDULER_INTERVAL_HOURS || 24));
    const maxPerTemplate = Math.max(1, Number(process.env.RECURRING_SCHEDULER_MAX_PER_TEMPLATE || 12));
    const intervalMs = intervalHours * 60 * 60 * 1000;
    const run = async () => {
      try {
        const api = server.eazinvoiceApi;
        const result = await api.runRecurringInvoiceSchedulerForAllUsers({
          targetDate: new Date().toISOString().slice(0, 10),
          maxPerTemplate,
        });
        await syncSchedulerInvoiceReportRows(result, "background-recurring-scheduler");
        if (result.createdCount > 0) {
          console.log(`Eazinvoice recurring scheduler created ${result.createdCount} draft(s).`);
        }
      } catch (error) {
        console.error("Eazinvoice recurring scheduler failed:", error.message);
      }
    };
    const startupDelayMs = Math.min(60000, Math.max(1000, Number(process.env.RECURRING_SCHEDULER_STARTUP_DELAY_MS || 10000)));
    const startupTimer = setTimeout(run, startupDelayMs);
    const intervalTimer = setInterval(run, intervalMs);
    server.on("close", () => {
      clearTimeout(startupTimer);
      clearInterval(intervalTimer);
    });
  }
}

function setupBusinessNotificationScheduler(server) {
  const enabled = String(process.env.BUSINESS_NOTIFICATION_SCHEDULER_ENABLED || "").toLowerCase() === "true";
  if (!enabled) return;
  const intervalHours = Math.max(1, Number(process.env.BUSINESS_NOTIFICATION_SCHEDULER_INTERVAL_HOURS || 24));
  const intervalMs = intervalHours * 60 * 60 * 1000;
  const run = async () => {
    try {
      if (typeof server.eazinvoiceRunBusinessNotifications !== "function") return;
      const result = await server.eazinvoiceRunBusinessNotifications({
        targetDate: new Date().toISOString().slice(0, 10),
        includeDigest: String(process.env.BUSINESS_NOTIFICATION_DIGEST_ENABLED || "").toLowerCase() === "true",
      });
      if ((result.sent || 0) + (result.failed || 0) + (result.notConfigured || 0) > 0) {
        console.log(`Eazinvoice Business notification scheduler processed ${result.notices.length} notice(s).`);
      }
    } catch (error) {
      console.error("Eazinvoice Business notification scheduler failed:", error.message);
    }
  };
  const startupDelayMs = Math.min(60000, Math.max(1000, Number(process.env.BUSINESS_NOTIFICATION_STARTUP_DELAY_MS || 15000)));
  const startupTimer = setTimeout(run, startupDelayMs);
  const intervalTimer = setInterval(run, intervalMs);
  server.on("close", () => {
    clearTimeout(startupTimer);
    clearInterval(intervalTimer);
  });
}

function setupProviderRecoveryScheduler(server) {
  if (String(process.env.PROVIDER_RECOVERY_SCHEDULER_ENABLED || "true").toLowerCase() === "false") return;
  const intervalMs = Math.max(10000, Number(process.env.PROVIDER_RECOVERY_INTERVAL_MS || 30000));
  const run = async () => {
    try {
      const api = server.eazinvoiceApi;
      const candidates = [
        ...api.listProviderRecoveryEvents({ status: "received" }),
        ...api.listProviderRecoveryEvents({ status: "verified_pending" }),
        ...api.listProviderRecoveryEvents({ due: true }),
        ...api.listProviderRecoveryEvents({ status: "processing" }),
      ];
      const seen = new Set();
      for (const event of candidates) {
        if (seen.has(event.id)) continue;
        seen.add(event.id);
        await server.eazinvoiceProcessProviderRecoveryEvent(event.id);
      }
    } catch (error) {
      console.error("Eazinvoice provider recovery scheduler failed:", error.message);
    }
  };
  const startupTimer = setTimeout(run, Math.min(60000, Math.max(1000, Number(process.env.PROVIDER_RECOVERY_STARTUP_DELAY_MS || 5000))));
  const intervalTimer = setInterval(run, intervalMs);
  server.on("close", () => {
    clearTimeout(startupTimer);
    clearInterval(intervalTimer);
  });
}

export async function createServerAsync(options = {}) {
  assertProductionConfig(options);
  if (wantsPostgresStorage(options) && process.env.DATABASE_URL && options.rejectAmbientPostgresConfig !== false) {
    throw new Error("Ambient DATABASE_URL is forbidden during secure startup.");
  }
  if (options.acceptanceMode === "kyc-4b") {
    if (!options.tenantRuntimePool) throw new Error("KYC-4B acceptance requires an explicit tenantRuntimePool.");
    if (!options.sessionAdapter) throw new Error("KYC-4B acceptance requires an explicit sessionAdapter.");
    if (process.env.EAZINVOICE_SESSION_DATABASE_URL) throw new Error("KYC-4B acceptance forbids ambient EAZINVOICE_SESSION_DATABASE_URL.");
    if (!options.companyDataPlane) throw new Error("KYC-4B acceptance requires an explicit company data plane.");
  }
  try {
  if (!options.store && options.persist !== false && wantsPostgresStorage(options)) {
    if (!options.startupReadPool) {
      throw new Error("Secure PostgreSQL startup requires an explicitly injected startupReadPool.");
    }
    await validatePostgresConnection({ pool: options.startupReadPool });
    const schema = await validatePostgresSchema(undefined, { pool: options.startupReadPool });
    if (!schema.compatible) {
      throw new Error(`Postgres schema is not compatible. Required migration ${schema.requiredMigration}; current ${schema.currentMigration || "none"}.`);
    }
    const persistenceAdapter = await createPostgresPersistenceAdapter({
      writeCeilingGuardFactory: options.postgresWriteCeilingGuardFactory,
      globalStateService: options.globalStateService,
    });
    const server = createServer({
      ...options,
      persistenceAdapter,
    });
    return server;
  }
  const server = createServer(options);
  return server;
  } catch (error) {
    throw error;
  }
}

export function startServer(port = 3001) {
  if (wantsPostgresStorage()) {
    throw new Error(
      "PostgreSQL startup requires verified restricted-role dependencies. Use startServerAsync()."
    );
  }
  const server = createServer();
  server.listen(port);
  setupRecurringScheduler(server);
  setupBusinessNotificationScheduler(server);
  setupProviderRecoveryScheduler(server);
  return server;
}

export async function startServerAsync(port = 3001, options = {}) {
  const dependencies = await createSecureStartupDependencies();

  try {
    const server = await createServerAsync({
      ...options,
      startupReadPool: dependencies.startupReadPool,
      tenantRuntimePool: dependencies.tenantRuntimePool,
      globalStateService: dependencies.globalStateService,
    });

    server.once("close", () => {
      void dependencies.close().catch((error) => {
        console.error("Secure PostgreSQL pool cleanup failed:", error.message);
      });
    });

    server.listen(port);
    // Schedulers are tenant/application-runtime consumers. They must not
    // start when only global-state and startup-read dependencies exist.
    if (options.tenantRuntimePool || options.companyDataPlane) {
      setupRecurringScheduler(server);
      setupBusinessNotificationScheduler(server);
      setupProviderRecoveryScheduler(server);
    }

    return server;
  } catch (error) {
    await dependencies.close();
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (wantsPostgresStorage()) {
    await startServerAsync(Number(process.env.PORT || 3001));
  } else {
    startServer(Number(process.env.PORT || 3001));
  }
  console.log(`Eazinvoice API running on http://localhost:${process.env.PORT || 3001}`);
}
