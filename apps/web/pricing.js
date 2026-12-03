const categories = [
  ["Core Business", [["basicInvoices", "Basic invoicing"], ["gstInvoices", "GST invoices"], ["multiBusiness", "Multiple companies"]]],
  ["Payments & Accounting", [["manualPayments", "Manual payment tracking"], ["razorpayCollections", "Payment links"]]],
  ["Communication & Automation", [["whatsappShare", "WhatsApp sharing"], ["documentEmailShare", "Email sharing"], ["recurringInvoices", "Recurring invoices"]]],
  ["AI & Integrations", [["aiInvoiceAssist", "AI invoice assistant"], ["advancedReports", "Advanced reports"], ["apiAccess", "API access"]]],
  ["Team & Companies", [["teamAccess", "Team access"]]],
  ["Usage, Security & Compliance", [["verificationLimits", "Free verification limits"]]],
];
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
function featureState(plan, key) {
  if (key === "verificationLimits") return plan.plan === "free";
  return Boolean(plan.features?.[key]);
}
function featureText(plan, key) {
  if (key !== "verificationLimits") return "";
  const limits = plan.verificationLimits;
  if (!limits) return "";
  return `Before verification: ${limits.preVerification.finalizedInvoicesTotal} finalized invoices, ${limits.preVerification.activeCustomers} active customers, ${limits.preVerification.finalizedPurchaseOrdersTotal} finalized POs; after verification: ${limits.verified.finalizedInvoicesPerMonth}/month, ${limits.verified.activeCustomers} active customers, ${limits.verified.finalizedPurchaseOrdersPerMonth}/month POs.`;
}
const grid = document.querySelector("#pricingGrid"); const period = document.querySelector("#billingPeriod"); let plans = [];
function render() { const annual = period.value === "annual"; grid.innerHTML = plans.map((plan) => `<article class="plan-card"><h2>${plan.label}</h2><p>${annual ? `${money(plan.annualAmount)} billed yearly` : `${money(plan.monthlyAmount)}/month`}</p><small>${annual && plan.annualSavings ? `Save ${money(plan.annualSavings)} per year` : ""}</small><p>${Number(plan.additionalTeamMembers || 0)} additional team members</p>${categories.map(([category, rows]) => `<section><h3>${category}</h3>${rows.map(([key, label]) => `<div class="feature"><span>${label}</span><strong aria-label="${featureState(plan, key) ? "Included" : "Unavailable"}">${featureState(plan, key) ? "✓" : "—"}</strong>${featureText(plan, key) ? `<small>${featureText(plan, key)}</small>` : ""}</div>`).join("")}</section>`).join("")}</article>`).join(""); }
period.addEventListener("change", render);
fetch("/plans", { credentials: "same-origin" }).then((response) => response.ok ? response.json() : Promise.reject(new Error("Pricing catalog unavailable"))).then((payload) => { plans = payload.catalog || payload; render(); }).catch(() => { grid.textContent = "Pricing is temporarily unavailable."; });
