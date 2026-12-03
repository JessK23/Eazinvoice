const API_BASE = typeof window !== "undefined" && window.location?.origin
  ? window.location.origin
  : "http://localhost:3001";

export class ApiRequestError extends Error {
  constructor(message, { status, payload, path } = {}) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.payload = payload;
    this.path = path;
  }
}

function authHeaders(token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (typeof window !== "undefined") {
    const previewPlan = window.localStorage?.getItem("eazinvoice_admin_plan_preview") || "";
    if (previewPlan) headers["X-Eazinvoice-Plan-Preview"] = previewPlan;
  }
  return headers;
}

async function request(path, { method = "GET", body, token } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(token),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const responseText = await response.text();
  let payload = {};
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      payload = { message: responseText };
    }
  }
  if (!response.ok) {
    throw new ApiRequestError(
      payload.error || payload.message || `Request failed (${response.status})`,
      { status: response.status, payload, path },
    );
  }
  return payload;
}

function queryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : "";
}

export const apiClient = {
  signup(body) {
    return request("/auth/signup", { method: "POST", body });
  },
  login(body) {
    return request("/auth/login", { method: "POST", body });
  },
  requestEmailOtp(body) {
    return request("/auth/email-otp/request", { method: "POST", body });
  },
  loginWithGoogle(body) {
    return request("/auth/google", { method: "POST", body });
  },
  adminLogin(body) {
    return request("/auth/admin", { method: "POST", body });
  },
  startGoogleOAuth(mode = "login") {
    return `${API_BASE}/auth/google/start?mode=${encodeURIComponent(mode)}`;
  },
  me(token) {
    return request("/me", { token });
  },
  updateMe(token, body) {
    return request("/me", { method: "PATCH", token, body });
  },
  getPlan(token) {
    return request("/plan/free", { token });
  },
  listPlans(token) {
    return request("/plans", { token });
  },
  listCompanies(token, options = {}) {
    return request(`/companies${queryString(options)}`, { token });
  },
  createCompany(token, body) {
    return request("/companies", { method: "POST", token, body });
  },
  updateCompany(token, companyId, body, options = {}) {
    return request(`/companies/${companyId}${queryString(options)}`, { method: "PATCH", token, body });
  },
  listCustomers(token, options = {}) {
    return request(`/customers${queryString(options)}`, { token });
  },
  createCustomer(token, body) {
    return request("/customers", { method: "POST", token, body });
  },
  updateCustomer(token, customerId, body) {
    return request(`/customers/${customerId}`, { method: "PATCH", token, body });
  },
  deleteCustomer(token, customerId, options = {}) {
    return request(`/customers/${customerId}${queryString(options)}`, { method: "DELETE", token });
  },
  reactivateCustomer(token, customerId, body = {}) {
    return request(`/customers/${customerId}/reactivate`, { method: "POST", token, body });
  },
  listVendors(token, options = {}) {
    return request(`/vendors${queryString(options)}`, { token });
  },
  createVendor(token, body) {
    return request("/vendors", { method: "POST", token, body });
  },
  updateVendor(token, vendorId, body) {
    return request(`/vendors/${vendorId}`, { method: "PATCH", token, body });
  },
  deleteVendor(token, vendorId, options = {}) {
    return request(`/vendors/${vendorId}${queryString(options)}`, { method: "DELETE", token });
  },
  reactivateVendor(token, vendorId, body = {}) {
    return request(`/vendors/${vendorId}/reactivate`, { method: "POST", token, body });
  },
  listVendorBills(token, options = {}) {
    return request(`/vendor-bills${queryString(options)}`, { token });
  },
  createVendorBill(token, body) {
    return request("/vendor-bills", { method: "POST", token, body });
  },
  getVendorBill(token, billId, options = {}) {
    return request(`/vendor-bills/${billId}${queryString(options)}`, { token });
  },
  updateVendorBill(token, billId, body) {
    return request(`/vendor-bills/${billId}`, { method: "PATCH", token, body });
  },
  recordVendorBillPayment(token, billId, body) {
    return request(`/vendor-bills/${billId}/payments`, { method: "POST", token, body });
  },
  listExpenses(token, options = {}) {
    return request(`/expenses${queryString(options)}`, { token });
  },
  createExpense(token, body) {
    return request("/expenses", { method: "POST", token, body });
  },
  getExpense(token, expenseId, options = {}) {
    return request(`/expenses/${expenseId}${queryString(options)}`, { token });
  },
  reverseExpense(token, expenseId, body = {}) {
    return request(`/expenses/${expenseId}/reverse`, { method: "POST", token, body });
  },
  listExpenseCategories(token, options = {}) {
    return request(`/expense-categories${queryString(options)}`, { token });
  },
  createExpenseCategory(token, body) {
    return request("/expense-categories", { method: "POST", token, body });
  },
  updateExpenseCategory(token, categoryId, body) {
    return request(`/expense-categories/${encodeURIComponent(categoryId)}`, { method: "PATCH", token, body });
  },
  listInvoices(token, options = {}) {
    return request(`/invoices${queryString(options)}`, { token });
  },
  createInvoice(token, body) {
    return request("/invoices", { method: "POST", token, body });
  },
  updateInvoice(token, invoiceId, body, options = {}) {
    return request(`/invoices/${invoiceId}${queryString(options)}`, { method: "PATCH", token, body });
  },
  finalizeInvoice(token, invoiceId, body = {}) {
    return request(`/invoices/${invoiceId}/finalize`, { method: "POST", token, body });
  },
  archiveInvoice(token, invoiceId, body = {}) {
    return request(`/invoices/${invoiceId}/archive`, { method: "POST", token, body });
  },
  restoreInvoice(token, invoiceId, body = {}) {
    return request(`/invoices/${invoiceId}/restore`, { method: "POST", token, body });
  },
  deleteInvoice(token, invoiceId, options = {}) {
    return request(`/invoices/${invoiceId}${queryString(options)}`, { method: "DELETE", token });
  },
  recordInvoicePayment(token, invoiceId, body) {
    return request(`/invoices/${invoiceId}/payments`, { method: "POST", token, body });
  },
  createInvoicePaymentLink(token, invoiceId, body = {}) {
    return request(`/invoices/${invoiceId}/payment-link`, { method: "POST", token, body });
  },
  emailInvoice(token, invoiceId, body = {}) {
    return request(`/invoices/${invoiceId}/email`, { method: "POST", token, body });
  },
  whatsappInvoice(token, invoiceId, body = {}) {
    return request(`/invoices/${invoiceId}/whatsapp`, { method: "POST", token, body });
  },
  runRecurringInvoiceDrafts(token, body = {}) {
    return request("/invoices/recurring/run", { method: "POST", token, body });
  },
  createRazorpayOrder(token, body) {
    return request("/billing/razorpay/order", { method: "POST", token, body });
  },
  verifyRazorpayPayment(token, body) {
    return request("/billing/razorpay/verify", { method: "POST", token, body });
  },
  listPayments(token, options = {}) {
    return request(`/payments${queryString(options)}`, { token });
  },
  listPaymentAllocations(token, options = {}) {
    return request(`/payment-allocations${queryString(options)}`, { token });
  },
  listPaymentRequests(token, options = {}) {
    return request(`/payment-requests${queryString(options)}`, { token });
  },
  getPaymentRequest(token, requestId, options = {}) {
    return request(`/payment-requests/${encodeURIComponent(requestId)}${queryString(options)}`, { token });
  },
  getPublicPaymentRequest(publicToken) {
    return request(`/public/payment-requests/${encodeURIComponent(publicToken)}`);
  },
  preparePublicPaymentRequest(publicToken) {
    return request(`/public/payment-requests/${encodeURIComponent(publicToken)}`, { method: "POST", body: {} });
  },
  createPaymentRequest(token, body) {
    return request("/payment-requests", { method: "POST", token, body });
  },
  cancelPaymentRequest(token, requestId, body = {}) {
    return request(`/payment-requests/${encodeURIComponent(requestId)}/cancel`, { method: "POST", token, body });
  },
  createPaymentAllocation(token, body) {
    return request("/payment-allocations", { method: "POST", token, body });
  },
  reversePaymentAllocation(token, allocationId, body = {}) {
    return request(`/payment-allocations/${encodeURIComponent(allocationId)}/reverse`, { method: "POST", token, body });
  },
  listCreditNotes(token, options = {}) {
    return request(`/credit-notes${queryString(options)}`, { token });
  },
  createCreditNote(token, body) {
    return request("/credit-notes", { method: "POST", token, body });
  },
  listVendorCredits(token, options = {}) {
    return request(`/vendor-credits${queryString(options)}`, { token });
  },
  createVendorCredit(token, body) {
    return request("/vendor-credits", { method: "POST", token, body });
  },
  listPaymentReversals(token, options = {}) {
    return request(`/payment-reversals${queryString(options)}`, { token });
  },
  reverseCustomerPayment(token, body) {
    return request("/payment-reversals", { method: "POST", token, body });
  },
  listVendorPaymentReversals(token, options = {}) {
    return request(`/vendor-payment-reversals${queryString(options)}`, { token });
  },
  reverseVendorPayment(token, body) {
    return request("/vendor-payment-reversals", { method: "POST", token, body });
  },
  listCustomerRefunds(token, options = {}) {
    return request(`/customer-refunds${queryString(options)}`, { token });
  },
  createCustomerRefund(token, body) {
    return request("/customer-refunds", { method: "POST", token, body });
  },
  listVendorRefunds(token, options = {}) {
    return request(`/vendor-refunds${queryString(options)}`, { token });
  },
  createVendorRefund(token, body) {
    return request("/vendor-refunds", { method: "POST", token, body });
  },
  listPurchaseOrders(token, options = {}) {
    return request(`/purchase-orders${queryString(options)}`, { token });
  },
  createPurchaseOrder(token, body) {
    return request("/purchase-orders", { method: "POST", token, body });
  },
  updatePurchaseOrder(token, poId, body, options = {}) {
    return request(`/purchase-orders/${poId}${queryString(options)}`, { method: "PATCH", token, body });
  },
  issuePurchaseOrder(token, poId, body = {}) {
    return request(`/purchase-orders/${poId}/issue`, { method: "POST", token, body });
  },
  recordPurchaseOrderPayment(token, poId, body) {
    return request(`/purchase-orders/${poId}/payments`, { method: "POST", token, body });
  },
  emailPurchaseOrder(token, poId, body = {}) {
    return request(`/purchase-orders/${poId}/email`, { method: "POST", token, body });
  },
  deletePurchaseOrder(token, poId, options = {}) {
    return request(`/purchase-orders/${poId}${queryString(options)}`, { method: "DELETE", token });
  },
  createSubscription(token, body) {
    return request("/subscriptions", { method: "POST", token, body });
  },
  listMySubscriptions(token) {
    return request("/subscriptions/me", { token });
  },
  cancelSubscription(token, subscriptionId, body = {}) {
    return request(`/subscriptions/${subscriptionId}/cancel`, { method: "POST", token, body });
  },
  renewSubscription(token, subscriptionId, body = {}) {
    return request(`/subscriptions/${subscriptionId}/renew`, { method: "POST", token, body });
  },
  downgradeSubscription(token, subscriptionId, body = {}) {
    return request(`/subscriptions/${subscriptionId}/downgrade`, { method: "POST", token, body });
  },
  createReport(token, body) {
    return request("/reports", { method: "POST", token, body });
  },
  listReports(token, options = {}) {
    return request(`/reports${queryString(options)}`, { token });
  },
  runAiCommand(token, body) {
    return request("/ai/command", { method: "POST", token, body });
  },
  runAiAgentCommand(token, body) {
    return request("/ai-agent/command", { method: "POST", token, body });
  },
  getAiUsage(token, filters = {}) {
    return request(`/ai/usage${queryString(filters)}`, { token });
  },
  getAdminAiUsage(token, filters = {}) {
    return request(`/admin/ai-usage${queryString(filters)}`, { token });
  },
  uploadDocuments(token, files) {
    return request("/uploads", { method: "POST", token, body: { files } });
  },
  uploadKycDocuments(token, payload = {}) {
    return request("/kyc/documents", {
      method: "POST",
      token,
      body: {
        files: Array.isArray(payload.files) ? payload.files : [],
        companyId: payload.companyId || "",
        businessId: payload.businessId || "",
        workspaceOwnerUserId: payload.workspaceOwnerUserId || "",
        idempotencyKey: payload.idempotencyKey || "",
      },
    });
  },
  getAdminMoney(token) {
    return request("/admin/money", { token });
  },
  getAdminSubscriptionAudit(token) {
    return request("/admin/subscription-audit", { token });
  },
  getAdminOperations(token) {
    return request("/admin/operations", { token });
  },
  getAdminGateway(token) {
    return request("/admin/gateway", { token });
  },
  getAdminPersistence(token) {
    return request("/admin/persistence", { token });
  },
  getAdminRecurringStatus(token) {
    return request("/admin/recurring/status", { token });
  },
  runAdminRecurringScheduler(token, body = {}) {
    return request("/admin/recurring/run", { method: "POST", token, body });
  },
  getAdminBusinessNotificationStatus(token) {
    return request("/admin/business-notifications/status", { token });
  },
  runAdminBusinessNotificationScheduler(token, body = {}) {
    return request("/admin/business-notifications/run", { method: "POST", token, body });
  },
  listAdminUsers(token) {
    return request("/admin/users", { token });
  },
  setAdminUserRestriction(token, userId, action, reason) {
    return request(`/admin/users/${userId}?action=${encodeURIComponent(action)}`, {
      method: "PATCH",
      token,
      body: { reason },
    });
  },
  setAdminUserPermissions(token, userId, permissions) {
    return request(`/admin/users/${userId}?action=permissions`, {
      method: "PATCH",
      token,
      body: { permissions },
    });
  },
  getAdminKycReview(token) {
    return request("/admin/kyc-review", { token });
  },
  getAdminKycReviewCompany(token, companyId) {
    return request(`/admin/kyc-review/${companyId}`, { token });
  },
  async getAdminKycDocument(token, companyId, documentId) {
    const response = await fetch(`${API_BASE}/admin/kyc-review/${companyId}/documents/${documentId}`, {
      method: "GET",
      headers: {
        ...authHeaders(token),
      },
    });
    if (!response.ok) {
      const responseText = await response.text();
      let payload = {};
      try {
        payload = responseText ? JSON.parse(responseText) : {};
      } catch {
        payload = { message: responseText };
      }
      throw new Error(payload.error || payload.message || `Request failed (${response.status})`);
    }
    const blob = await response.blob();
    return {
      blob,
      contentType: response.headers.get("content-type") || "application/octet-stream",
      contentDisposition: response.headers.get("content-disposition") || "",
    };
  },
  reviewKyc(token, companyId, action, reason, submissionRevision = "") {
    return request(`/admin/kyc-review/${companyId}?action=${encodeURIComponent(action)}`, {
      method: "PATCH",
      token,
      body: { reason, submissionRevision },
    });
  },
  getReportSummary(token, filters = {}) {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim()) {
        query.set(key, value);
      }
    });
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return request(`/reports/summary${suffix}`, { token });
  },
  getAccountingSummary(token, filters = {}) {
    return request(`/accounting/summary${queryString(filters)}`, { token });
  },
  getGeneralLedger(token, filters = {}) {
    return request(`/accounting/general-ledger${queryString(filters)}`, { token });
  },
  listLedgerAccounts(token, filters = {}) {
    return request(`/accounting/accounts${queryString(filters)}`, { token });
  },
  createLedgerAccount(token, body) {
    return request("/accounting/accounts", { method: "POST", token, body });
  },
  listJournalEntries(token, filters = {}) {
    return request(`/accounting/journals${queryString(filters)}`, { token });
  },
  createJournalEntry(token, body) {
    return request("/accounting/journals", { method: "POST", token, body });
  },
  getAccountingBook(token, filters = {}) {
    return request(`/accounting/books${queryString(filters)}`, { token });
  },
  getGstComplianceSummary(token, filters = {}) {
    return request(`/accounting/gst-summary${queryString(filters)}`, { token });
  },
  getLedgerAccountEntries(token, accountId, filters = {}) {
    return request(`/accounting/accounts/${encodeURIComponent(accountId)}/ledger${queryString(filters)}`, { token });
  },
  getFinancialReport(token, reportType, filters = {}) {
    return request(`/reports/${encodeURIComponent(reportType)}${queryString(filters)}`, { token });
  },
  listAccountingPeriods(token, options = {}) {
    return request(`/accounting/periods${queryString(options)}`, { token });
  },
  getAccountingPeriodReadiness(token, options = {}) {
    return request(`/accounting/periods/readiness${queryString(options)}`, { token });
  },
  changeAccountingPeriodStatus(token, body) {
    return request("/accounting/periods/status", { method: "POST", token, body });
  },
  listOpeningBalances(token, options = {}) {
    return request(`/accounting/opening-balances${queryString(options)}`, { token });
  },
  createOpeningBalance(token, body) {
    return request("/accounting/opening-balances", { method: "POST", token, body });
  },
  listFinancialYears(token, options = {}) {
    return request(`/accounting/financial-years${queryString(options)}`, { token });
  },
  listYearEndCloses(token, options = {}) {
    return request(`/accounting/year-end-closes${queryString(options)}`, { token });
  },
  getYearEndCloseReadiness(token, options = {}) {
    return request(`/accounting/year-end-close/readiness${queryString(options)}`, { token });
  },
  previewYearEndClose(token, options = {}) {
    return request(`/accounting/year-end-close/preview${queryString(options)}`, { token });
  },
  executeYearEndClose(token, body) {
    return request("/accounting/year-end-close", { method: "POST", token, body });
  },
  reopenYearEndClose(token, closeId, body) {
    return request(`/accounting/year-end-closes/${encodeURIComponent(closeId)}/reopen`, { method: "POST", token, body });
  },
  listBankAccounts(token, options = {}) {
    return request(`/bank/accounts${queryString(options)}`, { token });
  },
  createBankAccount(token, body) {
    return request("/bank/accounts", { method: "POST", token, body });
  },
  listBankStatementLines(token, options = {}) {
    return request(`/bank/statement-lines${queryString(options)}`, { token });
  },
  importBankStatement(token, body) {
    return request("/bank/statement-imports", { method: "POST", token, body });
  },
  getBankMatchSuggestions(token, statementLineId, options = {}) {
    return request(`/bank/statement-lines/${encodeURIComponent(statementLineId)}/suggestions${queryString(options)}`, { token });
  },
  confirmBankMatch(token, body) {
    return request("/bank/reconciliation/matches", { method: "POST", token, body });
  },
  unmatchBankReconciliation(token, matchId, options = {}) {
    return request(`/bank/reconciliation/matches/${encodeURIComponent(matchId)}${queryString(options)}`, { method: "DELETE", token });
  },
  getBankReconciliationSummary(token, options = {}) {
    return request(`/bank/reconciliation/summary${queryString(options)}`, { token });
  },
  listTeamMembers(token, options = {}) {
    return request(`/business/team${queryString(options)}`, { token });
  },
  listBusinessWorkspaces(token) {
    return request("/business/workspaces", { token });
  },
  createTeamMember(token, body) {
    return request("/business/team", { method: "POST", token, body });
  },
  updateTeamMember(token, memberId, body) {
    return request(`/business/team/${memberId}`, { method: "PATCH", token, body });
  },
  getBusinessSettings(token, options = {}) {
    return request(`/business/settings${queryString(options)}`, { token });
  },
  updateBusinessSettings(token, body) {
    return request("/business/settings", { method: "PATCH", token, body });
  },
  validateBusinessEmailSettings(token, body) {
    return request("/business/settings/email/test", { method: "POST", token, body });
  },
  getBusinessComplianceDashboard(token, options = {}) {
    return request(`/business/compliance-dashboard${queryString(options)}`, { token });
  },
  updateComplianceTask(token, taskId, body) {
    return request(`/business/compliance-tasks/${encodeURIComponent(taskId)}`, { method: "PATCH", token, body });
  },
  sendComplianceReminder(token, taskId, body = {}) {
    return request(`/business/compliance-tasks/${encodeURIComponent(taskId)}/reminder`, { method: "POST", token, body });
  },
  listApprovalRequests(token, options = {}) {
    return request(`/business/approvals${queryString(options)}`, { token });
  },
  createApprovalRequest(token, body) {
    return request("/business/approvals", { method: "POST", token, body });
  },
  decideApprovalRequest(token, approvalId, body) {
    return request(`/business/approvals/${approvalId}`, { method: "PATCH", token, body });
  },
  listApiKeys(token, options = {}) {
    return request(`/business/api-keys${queryString(options)}`, { token });
  },
  createApiKey(token, body) {
    return request("/business/api-keys", { method: "POST", token, body });
  },
  revokeApiKey(token, apiKeyId, options = {}) {
    return request(`/business/api-keys/${apiKeyId}${queryString(options)}`, { method: "DELETE", token });
  },
  listBusinessAuditEvents(token, options = {}) {
    return request(`/business/audit-events${queryString(options)}`, { token });
  },
  listBusinessNotifications(token, options = {}) {
    return request(`/business/notifications${queryString(options)}`, { token });
  },
  retryBusinessNotification(token, body = {}) {
    return request("/business/notifications/retry", { method: "POST", token, body });
  },
};
