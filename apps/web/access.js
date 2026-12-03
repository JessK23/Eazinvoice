const API_BASE = window.location.origin;
const initialParams = new URLSearchParams(window.location.search);
const tokenFromUrl = initialParams.get("token") || "";
const legacyAccessTab = initialParams.get("tab") || "";

if (tokenFromUrl) {
  localStorage.setItem("eazinvoice_token", tokenFromUrl);
  sessionStorage.setItem("eazinvoice_token", tokenFromUrl);
  document.cookie = `eazinvoice_token=${encodeURIComponent(tokenFromUrl)}; path=/; SameSite=Lax`;
  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete("token");
  window.history.replaceState({}, document.title, `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
}

const cookieToken = document.cookie
  .split(";")
  .map((part) => part.trim())
  .find((part) => part.startsWith("eazinvoice_token="))
  ?.split("=")[1];
const token = localStorage.getItem("eazinvoice_token")
  || sessionStorage.getItem("eazinvoice_token")
  || (cookieToken ? decodeURIComponent(cookieToken) : "")
  || tokenFromUrl;

const legacyAccessDestinations = {
  dashboard: "/apps/web/dashboard.html",
  invoice: "/apps/web/dashboard.html#invoices",
  po: "/apps/web/dashboard.html#purchase-orders",
  reports: "/apps/web/dashboard.html#reports",
  ai: "/apps/web/dashboard.html#ai-agent",
  features: "/apps/web/subscription.html",
};
if (legacyAccessDestinations[legacyAccessTab]) {
  window.location.replace(legacyAccessDestinations[legacyAccessTab]);
}

const app = document.getElementById("accessApp");
const tabs = document.querySelectorAll(".access-tab");
const panes = document.querySelectorAll(".access-pane");
const logout = document.getElementById("accessLogout");
const accessProfileMenu = document.getElementById("accessProfileMenu");
const accessProfileButton = document.getElementById("accessProfileButton");
const accessProfileDropdown = document.getElementById("accessProfileDropdown");
const accessProfileInitials = document.getElementById("accessProfileInitials");
const accessProfileName = document.getElementById("accessProfileName");
const accessProfileMeta = document.getElementById("accessProfileMeta");
const accessDropdownName = document.getElementById("accessDropdownName");
const accessDropdownEmail = document.getElementById("accessDropdownEmail");
const accessAdminLink = document.getElementById("accessAdminLink");
const profileForm = document.getElementById("profileForm");
const companyForm = document.getElementById("companyAccessForm");
const profileStatus = document.getElementById("profileStatus");
const companyStatus = document.getElementById("companyStatus");
const companyAccessTab = document.getElementById("companyAccessTab");
const addCompanyAccessBtn = document.getElementById("addCompanyAccessBtn");
const companyAccessHint = document.getElementById("companyAccessHint");
const businessProfileCompanySelector = document.getElementById("businessProfileCompanySelector");
const businessProfileCompanySelect = document.getElementById("businessProfileCompanySelect");
const accessTierBanner = document.getElementById("accessTierBanner");
const accessTierBannerBadge = document.getElementById("accessTierBannerBadge");
const accessTierBannerTitle = document.getElementById("accessTierBannerTitle");
const accessTierBannerText = document.getElementById("accessTierBannerText");
const accessTierBannerTags = document.getElementById("accessTierBannerTags");
const accessTierBannerMetric = document.getElementById("accessTierBannerMetric");
const accessTierBannerMetricText = document.getElementById("accessTierBannerMetricText");
const personalVerificationStatus = document.getElementById("personalVerificationStatus");
const businessVerificationStatus = document.getElementById("businessVerificationStatus");

let currentUser = null;
let companies = [];
let plan = null;
let adminAuthorized = false;
let activation = null;
let activeCompanyId = "";

function activeProfileCompany() {
  return companies.find((company) => String(company.id || company.businessId) === String(activeCompanyId)) || companies[0] || null;
}

function authHeaders() {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, { method = "GET", body } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...authHeaders() },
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
  if (!response.ok) throw new Error(payload.error || payload.message || `Request failed (${response.status})`);
  return payload;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

function renderTierBanner() {
  if (!accessTierBanner) return;
  const tier = (plan?.plan || "free").toLowerCase();
  if (app) app.dataset.plan = tier;
  if (accessTierBannerBadge) accessTierBannerBadge.textContent = plan?.label || `${tier.charAt(0).toUpperCase()}${tier.slice(1)} plan`;
  if (accessTierBannerTitle) accessTierBannerTitle.textContent = "Your account and plan";
  if (accessTierBannerText) accessTierBannerText.textContent = "Keep your account, business identity, and subscription details current.";
  if (accessTierBannerMetric) accessTierBannerMetric.textContent = "Workspace";
  if (accessTierBannerMetricText) accessTierBannerMetricText.textContent = "Open Workspace for invoices, PO/WO, reports, payments, and AI.";
  if (accessTierBannerTags) {
    accessTierBannerTags.innerHTML = ["Account profile", "Business profile", "Subscription"]
      .map((tag) => `<span class="pill blue">${escapeHtml(tag)}</span>`)
      .join("");
  }
}

const validTabs = new Set(Array.from(tabs).map((tab) => tab.dataset.tab).filter(Boolean));

function requestedTab() {
  const queryTab = new URLSearchParams(window.location.search).get("tab");
  const hashTab = window.location.hash ? window.location.hash.replace(/^#/, "") : "";
  return validTabs.has(queryTab) ? queryTab : validTabs.has(hashTab) ? hashTab : "status";
}

function showTab(name, { push = true } = {}) {
  const nextTab = validTabs.has(name) ? name : "status";
  tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === nextTab));
  panes.forEach((pane) => {
    pane.hidden = pane.dataset.pane !== nextTab;
  });
  if (push) {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", nextTab);
    window.history.pushState({ tab: nextTab }, "", `${url.pathname}${url.search}${url.hash}`);
  }
}

function fillForm(form, values) {
  if (!form) return;
  Object.entries(values).forEach(([key, value]) => {
    const input = form.elements[key];
    if (!input) return;
    if (input.type === "checkbox") input.checked = Boolean(value);
    else input.value = value || "";
  });
}

function verificationLabel(verified) {
  return verified ? '<span class="pill green">Verified</span>' : '<span class="pill yellow">Not Verified</span>';
}

function maskInternationalIdentifier(value) {
  const normalized = String(value || "").trim();
  if (!normalized) return "Not entered";
  if (normalized.length <= 4) return "••••";
  return `${"•".repeat(Math.max(4, normalized.length - 4))}${normalized.slice(-4)}`;
}

function resolveKycIdentifiers(company = {}) {
  const country = String(company.country || company.kycCountry || "IN").trim().toUpperCase();
  const entity = String(company.entityType || company.businessType || "company").trim().toLowerCase();
  const legal = String(company.legalStructure || "").trim().toLowerCase();
  if (country !== "IN") {
    const identifiers = ["Address Proof", "Country Tax ID / National ID"];
    if (!["freelancer", "consultant", "contractor"].includes(entity)) identifiers.push("Company Registration / Incorporation");
    identifiers.push("Supporting Documents");
    return identifiers;
  }
  if (["freelancer", "consultant", "contractor"].includes(entity)) return ["Personal PAN", "Aadhaar"];
  const pan = legal === "proprietorship" ? "Proprietor PAN" : "Entity PAN";
  const registration = {
    proprietorship: "Udyam Registration Number",
    private_limited: "CIN",
    public_limited: "CIN",
    section_8: "CIN",
    llp: "LLPIN",
    trust: "Trust Registration Number",
    society: "Society Registration Number",
  }[legal];
  const identifiers = [pan];
  if (["proprietorship", "private_limited", "public_limited", "llp", "section_8", "trust", "society"].includes(legal)) identifiers.push("GSTIN");
  if (registration) identifiers.push(registration);
  return identifiers;
}

function syncClassificationControls() {
  if (!companyForm) return;
  const country = String(companyForm.elements.country?.value || "IN").toUpperCase();
  const international = country !== "IN";
  document.getElementById("personalIdentityLabel")?.replaceChildren(international ? "Personal Identification Number" : "PAN Number");
  document.getElementById("personalVerificationHeading")?.replaceChildren(international ? "Document Verification Status" : "Personal KYC");
  document.getElementById("personalVerificationHint")?.replaceChildren(international
    ? "Upload the required documents for review by the EazInvoice Administrator. Your verification status will be updated once the documents have been reviewed."
    : "Validate personal identity details after saving your Account Profile.");
  document.getElementById("businessVerificationHeading")?.replaceChildren(international ? "Document Verification Status" : "KYC");
  document.getElementById("businessVerificationHint")?.replaceChildren(international
    ? "Upload the required documents for review by the EazInvoice Administrator. Your verification status will be updated once the documents have been reviewed."
    : "Validate applicable identity and registration details for the selected entity type. Provider-backed verification is authoritative.");
  const entityType = String(companyForm.elements.entityType?.value || "company").toLowerCase();
  const individual = ["freelancer", "consultant", "contractor"].includes(entityType);
  const nonprofit = entityType === "nonprofit" || entityType === "group";
  const legalSelect = companyForm.elements.legalStructure;
  if (individual) {
    if (legalSelect) {
      legalSelect.replaceChildren(new Option(entityType[0].toUpperCase() + entityType.slice(1), entityType));
      legalSelect.value = entityType;
      legalSelect.disabled = true;
    }
  } else if (legalSelect) {
    const options = nonprofit
      ? [["", "Not specified"], ["trust", "Trust"], ["society", "Society"], ["section_8", "Section 8 Company"]]
      : [["", "Not specified"], ["proprietorship", "Proprietorship"], ["private_limited", "Private Limited Company"], ["public_limited", "Public Limited Company"], ["llp", "LLP"], ["other_company", "Other supported company structure"]];
    const previous = legalSelect.value;
    legalSelect.replaceChildren(...options.map(([value, label]) => new Option(label, value)));
    legalSelect.value = options.some(([value]) => value === previous) ? previous : "";
    legalSelect.disabled = false;
  }
  const legalStructure = String(legalSelect?.value || "").toLowerCase();
  const gstRequired = ["proprietorship", "private_limited", "public_limited", "llp", "section_8", "trust", "society"].includes(legalStructure);
  const registrationField = document.getElementById("registrationNumberField");
  const udyamField = document.getElementById("udyamNumberField");
  const aadhaarField = document.getElementById("aadhaarLast4Field");
  const gstField = document.getElementById("gstNumberField");
  const panField = document.getElementById("businessPanField");
  const internationalTaxIdField = document.getElementById("internationalTaxIdField");
  const addressProofField = document.getElementById("addressProofField");
  const documentNamesField = document.getElementById("documentNamesField");
  if (internationalTaxIdField) internationalTaxIdField.hidden = !international;
  if (addressProofField) addressProofField.hidden = !international;
  if (documentNamesField) documentNamesField.hidden = !international;
  if (gstField) gstField.hidden = individual || !gstRequired;
  const registrationLabel = { private_limited: "CIN", public_limited: "CIN", section_8: "CIN", llp: "LLPIN", trust: "Trust Registration Number", society: "Society Registration Number", other_company: "Legal Registration Number" }[legalStructure] || "Registration Number";
  if (registrationField) {
    registrationField.hidden = individual || !Object.prototype.hasOwnProperty.call({ private_limited: 1, public_limited: 1, llp: 1, section_8: 1, trust: 1, society: 1, other_company: 1 }, legalStructure);
    registrationField.querySelector("span")?.replaceChildren(registrationLabel);
  }
  if (udyamField) udyamField.hidden = legalStructure !== "proprietorship";
  if (aadhaarField) aadhaarField.hidden = !individual || international;
  if (panField) panField.hidden = international && !individual;
  if (panField) panField.querySelector("span")?.replaceChildren(international && individual ? "Personal Identification Number" : individual ? "Personal PAN" : legalStructure === "proprietorship" ? "Proprietor PAN" : "Entity PAN");
}

function renderVerificationStatus() {
  syncClassificationControls();
  const personalVerified = activation?.activation?.personalKyc?.authoritativeVerified === true;
  if (personalVerificationStatus) {
    const personalInternational = String(activeProfileCompany()?.country || activeProfileCompany()?.kycCountry || "IN").toUpperCase() !== "IN";
    const personalReviewLabel = activeProfileCompany()?.verificationLabel || (String(activeProfileCompany()?.kycStatus || "").toLowerCase() === "verified" ? "Verified by EazInvoice" : "Pending Review");
    personalVerificationStatus.innerHTML = personalInternational
      ? `<div class="invoice-card" data-personal-verification-item><div><strong>International identity documentation</strong><div class="hint">${escapeHtml(activeProfileCompany()?.reviewNotes || "Submit applicable identity and address documents for administrator review.")}</div></div><span class="pill ${personalReviewLabel === "Verified by EazInvoice" ? "green" : "yellow"}">${escapeHtml(personalReviewLabel)}</span></div>`
      : `<div class="invoice-card" data-personal-verification-item><div><strong>Personal PAN / identity</strong><div class="hint">${personalVerified ? "Verified evidence is recorded for this identity." : "Provider verification required; no document is fabricated."}</div></div><div class="actions"><button type="button" class="ghost small" data-validate-personal>Validate</button>${verificationLabel(personalVerified)}</div></div>`;
  }
  const savedCompany = activeProfileCompany() || {};
  const company = companyForm ? {
    ...savedCompany,
    entityType: companyForm.elements.entityType?.value || savedCompany.entityType,
    country: companyForm.elements.country?.value || savedCompany.country || savedCompany.kycCountry || "IN",
    kycCountry: companyForm.elements.country?.value || savedCompany.kycCountry || savedCompany.country || "IN",
    legalStructure: companyForm.elements.legalStructure?.value || savedCompany.legalStructure,
    gstNumber: companyForm.elements.gstNumber?.value || savedCompany.gstNumber,
    panNumber: companyForm.elements.panNumber?.value || savedCompany.panNumber,
    registrationNumber: companyForm.elements.registrationNumber?.value || savedCompany.registrationNumber,
    udyamNumber: companyForm.elements.udyamNumber?.value || savedCompany.udyamNumber,
    aadhaarLast4: companyForm.elements.aadhaarLast4?.value || savedCompany.aadhaarLast4,
    taxId: companyForm.elements.taxId?.value || savedCompany.taxId,
    addressProof: companyForm.elements.addressProof?.value || savedCompany.addressProof,
    documentNames: companyForm.elements.documentNames?.value ? String(companyForm.elements.documentNames.value).split(/\r?\n/).filter(Boolean) : savedCompany.documentNames,
  } : savedCompany;
  const companyEntry = (activation?.activation?.companies || []).find((entry) => String(entry.businessId) === String(company.businessId || company.id));
  const companyVerified = companyEntry?.kyc?.authoritativeVerified === true
    || (String(company.country || company.kycCountry || "IN").toUpperCase() !== "IN"
      && String(company.kycStatus || "").toLowerCase() === "verified"
      && String(company.verificationMethod || "").toLowerCase() === "manual_platform_review");
  const verification = company.authoritativeKycVerification || company.currentKycVerification || {};
  const registrations = resolveKycIdentifiers(company);
  if (businessVerificationStatus) {
    const international = String(company.country || company.kycCountry || "IN").toUpperCase() !== "IN";
    if (international) {
      const individual = ["freelancer", "consultant", "contractor"].includes(String(company.entityType || company.businessType || "").toLowerCase());
      const reviewStatus = String(company.reviewStatus || company.kycStatus || "not_submitted").toLowerCase();
      const labels = {
        pending_review: "Pending Administrator Review",
        additional_documents_required: "Additional Documents Required",
        rejected: "Rejected",
        verified: "Verified by EazInvoice",
        approved: "Verified by EazInvoice",
      };
      const statusText = labels[reviewStatus] || "Not Submitted";
      const title = individual ? "Personal Identification Document" : "International Company Documentation";
      const identifier = individual ? `<div class="hint">Personal Identification Number: ${escapeHtml(maskInternationalIdentifier(company.taxId))}</div>` : "";
      businessVerificationStatus.innerHTML = `<div class="invoice-card" data-international-review-status><div><strong>${title}</strong>${identifier}<div class="hint">${escapeHtml(statusText)}</div>${company.reviewNotes ? `<div class="hint">${escapeHtml(company.reviewNotes)}</div>` : ""}</div><span class="pill ${reviewStatus === "verified" || reviewStatus === "approved" ? "green" : "yellow"}">${escapeHtml(statusText)}</span></div>`;
      return;
    }
    businessVerificationStatus.innerHTML = registrations.map((label) => {
      const verifiedType = String(verification.identifierType || verification.documentType || verification.registrationType || "").toLowerCase();
      const labelType = label.toLowerCase().replace(/[^a-z]/g, "");
      const verifiedForIdentifier = companyVerified && verifiedType && labelType.includes(verifiedType.replace(/[^a-z]/g, ""));
      return `<div class="invoice-card" data-verification-item="${escapeHtml(label)}"><div><strong>${escapeHtml(label)}</strong><div class="hint">${verifiedForIdentifier ? "Verified evidence is recorded for this identifier." : "Provider verification required; no document is fabricated."}</div></div><div class="actions"><button type="button" class="ghost small" data-validate-identifier="${escapeHtml(label)}">Validate</button>${verificationLabel(verifiedForIdentifier)}</div></div>`;
    }).join("");
  }
}

personalVerificationStatus?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-validate-personal]");
  if (!button) return;
  const hint = personalVerificationStatus.querySelector(".hint");
  const value = String(currentUser?.panNumber || profileForm?.elements?.panNumber?.value || "").trim();
  if (!value) {
    if (hint) hint.textContent = "Enter your PAN in the profile field before validation.";
    return;
  }
  if (hint) hint.textContent = "Verification unavailable: no authorized government/provider connection is configured. No Verified status was assigned.";
});

businessVerificationStatus?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-validate-identifier]");
  if (!button) return;
  const item = button.closest("[data-verification-item]");
  const hint = item?.querySelector(".hint");
  const label = button.dataset.validateIdentifier || "identifier";
  const company = activeProfileCompany() || {};
  const value = label === "GSTIN" ? company.gstNumber
    : ["CIN", "LLPIN", "Trust Registration Number", "Society Registration Number", "Legal Registration Number", "Company Registration / Incorporation"].includes(label) ? company.registrationNumber
      : ["Udyam Registration", "Udyam Registration Number"].includes(label) ? company.udyamNumber
        : ["Aadhaar", "Address Proof"].includes(label) ? (label === "Aadhaar" ? company.aadhaarLast4 : company.addressProof)
          : label === "Country Tax ID / National ID" ? company.taxId
            : label === "Supporting Documents" ? (company.documentNames || []).join(",")
              : company.panNumber;
  if (!String(value || "").trim()) {
    if (hint) hint.textContent = `Enter the ${label} in the profile field before validation.`;
    return;
  }
  if (hint) hint.textContent = "Verification unavailable: no authorized provider is configured. No Verified status was assigned.";
});

function renderAccess() {
  const activeCompany = activeProfileCompany();
  activeCompanyId = activeCompanyId || String(activeCompany?.id || activeCompany?.businessId || "");
  if (businessProfileCompanySelector && businessProfileCompanySelect) {
    businessProfileCompanySelector.hidden = companies.length < 2;
    businessProfileCompanySelect.innerHTML = companies.map((company) => `<option value="${escapeHtml(company.id || company.businessId || "")}">${escapeHtml(company.name || company.businessName || "Company")}</option>`).join("");
    businessProfileCompanySelect.value = activeCompanyId;
  }
  const type = currentUser?.subscriberType || (currentUser?.registrant ? "company" : "individual");
  const displayName = currentUser?.name || currentUser?.email || "User";
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]?.toUpperCase()).join("") || "U";

  accessProfileMenu?.removeAttribute("hidden");
  if (accessProfileInitials) accessProfileInitials.textContent = initials;
  if (accessProfileName) accessProfileName.textContent = displayName;
  if (accessProfileMeta) accessProfileMeta.textContent = adminAuthorized ? "Admin account" : `${(plan?.plan || "free").toUpperCase()} plan`;
  if (accessDropdownName) accessDropdownName.textContent = displayName;
  if (accessDropdownEmail) accessDropdownEmail.textContent = currentUser?.email || "";
  if (accessAdminLink) accessAdminLink.hidden = !adminAuthorized;

  localStorage.setItem("eazinvoice_user", JSON.stringify({
    name: displayName,
    email: currentUser?.email || "",
    role: currentUser?.role || "user",
    plan: plan?.plan || "free",
  }));

  setText("accessName", displayName);
  setText("accessEmail", currentUser?.email || "");
  setText("accessCompany", activeCompany
    ? `${activeCompany.name || "Business"} - ${activeCompany.entityType || "business"}`
    : type === "individual" ? "Individual account - no business profile yet" : "No business profile yet");
  setText("accessIntro", "Manage your profile, business details, account settings and subscription.");
  setText("accessPlanBadge", `${(plan?.plan || "free").toUpperCase()} Plan`);
  setText("statusPlan", (plan?.plan || "free").toUpperCase());
  setText("statusCompanies", `${companies.length}/${plan?.limits?.companies || 1}`);
  setText("statusEmail", currentUser?.emailVerified ? "Verified" : "Pending");
  setText("statusMobile", currentUser?.phone ? "Registered" : "Pending");
  renderTierBanner();

  const activity = document.getElementById("statusActivity");
  if (activity) {
    activity.innerHTML = `
      <div class="invoice-card">
        <div><strong>Account status</strong><div class="hint">${adminAuthorized ? "Administrator account" : "Standard account access"}</div></div>
        <span class="pill blue">${escapeHtml(currentUser?.accountStatus || "active")}</span>
      </div>
      <div class="invoice-card">
        <div><strong>Business profile</strong><div class="hint">${activeCompany ? escapeHtml(activeCompany.name || "Business details saved") : "No business profile saved"}</div></div>
        <span class="pill gold">${activeCompany ? "Available" : "Optional"}</span>
      </div>
      <div class="invoice-card">
        <div><strong>Plan and subscription</strong><div class="hint">${escapeHtml(plan?.status?.reason || "Account is within plan limits")}</div></div>
        <a class="ghost small" href="/apps/web/subscription.html">Manage</a>
      </div>`;
  }

  fillForm(profileForm, {
    name: currentUser?.name,
    email: currentUser?.email,
    phone: currentUser?.phone,
    role: currentUser?.role || "user",
    panNumber: currentUser?.panNumber,
    aadhaarLast4: currentUser?.aadhaarLast4 || String(currentUser?.aadhaarNumber || "").slice(-4),
  });
  fillForm(companyForm, activeCompany || { entityType: "company", name: "" });
  renderVerificationStatus();

  if (companyAccessTab) companyAccessTab.hidden = false;
  if (addCompanyAccessBtn) {
    addCompanyAccessBtn.hidden = Boolean(activeCompany);
    addCompanyAccessBtn.dataset.opening = "";
  }
  if (companyAccessHint) {
    companyAccessHint.textContent = activeCompany
      ? "Update the business identity associated with this account."
      : "Add a business identity without changing the existing profile data contract.";
  }
}

businessProfileCompanySelect?.addEventListener("change", () => {
  activeCompanyId = businessProfileCompanySelect.value;
  renderAccess();
  renderVerificationStatus();
});

companyForm?.elements.entityType?.addEventListener("change", () => {
  renderVerificationStatus();
});
companyForm?.elements.country?.addEventListener("change", () => {
  syncClassificationControls();
  renderVerificationStatus();
});
companyForm?.elements.legalStructure?.addEventListener("change", () => {
  renderVerificationStatus();
});

function normalizeRejectedAdminRoute() {
  if (legacyAccessTab !== "admin") return;
  const url = new URL(window.location.href);
  url.searchParams.delete("tab");
  window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
}

async function loadAccess() {
  if (!token) {
    window.location.replace("/apps/web/auth.html?tab=login");
    return;
  }
  try {
    const me = await request("/me");
    currentUser = me.user;
    plan = me.plan;
    activation = await request("/account/activation").catch(() => null);
    adminAuthorized = Boolean(me.admin?.authorized);
    if (legacyAccessTab === "admin" && adminAuthorized) {
      window.location.replace("/apps/web/admin.html");
      return;
    }
    normalizeRejectedAdminRoute();
    companies = await request("/companies");
    renderAccess();
    renderVerificationStatus();
    app?.removeAttribute("hidden");
  } catch {
    localStorage.removeItem("eazinvoice_token");
    sessionStorage.removeItem("eazinvoice_token");
    window.location.replace("/apps/web/auth.html?tab=login");
  }
}

tabs.forEach((tab) => tab.addEventListener("click", () => showTab(tab.dataset.tab)));
window.addEventListener("popstate", () => showTab(requestedTab(), { push: false }));

logout?.addEventListener("click", () => {
  localStorage.removeItem("eazinvoice_token");
  sessionStorage.removeItem("eazinvoice_token");
  localStorage.removeItem("eazinvoice_user");
  document.cookie = "eazinvoice_token=; path=/; Max-Age=0; SameSite=Lax";
  window.location.href = "/apps/web/index.html";
});

accessProfileButton?.addEventListener("click", () => {
  const isOpen = !accessProfileDropdown?.hidden;
  if (accessProfileDropdown) accessProfileDropdown.hidden = isOpen;
  accessProfileButton.setAttribute("aria-expanded", String(!isOpen));
});

document.addEventListener("click", (event) => {
  if (!accessProfileDropdown || accessProfileDropdown.hidden || !accessProfileButton) return;
  const target = event.target;
  if (target instanceof Node && (accessProfileDropdown.contains(target) || accessProfileButton.contains(target))) return;
  accessProfileDropdown.hidden = true;
  accessProfileButton.setAttribute("aria-expanded", "false");
});

document.querySelectorAll(".profile-tab-jump").forEach((button) => {
  button.addEventListener("click", () => {
    showTab(button.dataset.profileTab || "profile");
    if (accessProfileDropdown) accessProfileDropdown.hidden = true;
    accessProfileButton?.setAttribute("aria-expanded", "false");
  });
});

profileForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(profileForm);
  const type = currentUser?.subscriberType || (currentUser?.registrant ? "company" : "individual");
  const panNumber = String(data.get("panNumber") || "").trim();
  const currentPassword = String(data.get("currentPassword") || "");
  const newPassword = String(data.get("newPassword") || "");
  if (type === "individual" && !panNumber) {
    if (profileStatus) profileStatus.textContent = "PAN number is mandatory for individual profiles.";
    return;
  }
  if (newPassword && !currentPassword) {
    if (profileStatus) profileStatus.textContent = "Enter current password before setting a new password.";
    return;
  }
  try {
    const updated = await request("/me", {
      method: "PATCH",
      body: {
        name: data.get("name"),
        phone: data.get("phone"),
        panNumber,
        aadhaarLast4: data.get("aadhaarLast4"),
        currentPassword,
        newPassword,
      },
    });
    currentUser = updated.user;
    if (profileForm.elements.currentPassword) profileForm.elements.currentPassword.value = "";
    if (profileForm.elements.newPassword) profileForm.elements.newPassword.value = "";
    if (profileStatus) profileStatus.textContent = "Account profile updated.";
    renderAccess();
    renderVerificationStatus();
  } catch (error) {
    if (profileStatus) profileStatus.textContent = error.message;
  }
});

addCompanyAccessBtn?.addEventListener("click", () => {
  showTab("company");
  if (companyStatus) companyStatus.textContent = "Complete the business details and save the profile.";
});

companyForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(companyForm);
  const entityType = String(data.get("entityType") || "").toLowerCase();
  const legalStructure = String(data.get("legalStructure") || "").trim();
  if (!["freelancer", "consultant", "contractor"].includes(entityType) && !legalStructure) {
    if (companyStatus) companyStatus.textContent = "Select a legal structure before saving this business profile.";
    return;
  }
  try {
    const payload = {
      profilePurpose: "onboarding",
      name: data.get("name"),
      businessType: data.get("businessType"),
      country: data.get("country") || "IN",
      kycCountry: data.get("country") || "IN",
      entityType: data.get("entityType"),
      legalStructure,
      gstNumber: data.get("gstNumber"),
      registrationNumber: data.get("registrationNumber"),
      udyamNumber: data.get("udyamNumber"),
      aadhaarLast4: data.get("aadhaarLast4"),
      panNumber: data.get("panNumber"),
      phone: data.get("phone"),
      email: data.get("email"),
      state: data.get("state"),
      pincode: data.get("pincode"),
      upiId: data.get("upiId"),
      address: data.get("address"),
      bankDetails: data.get("bankDetails"),
      taxId: data.get("taxId"),
      addressProof: data.get("addressProof"),
    };
    const existingCompany = activeProfileCompany();
    const company = existingCompany
      ? await request(`/companies/${existingCompany.id}`, { method: "PATCH", body: payload })
      : await request("/companies", { method: "POST", body: payload });
    const selectedFiles = Array.from(companyForm.elements.documentFiles?.files || []);
    if (selectedFiles.length && company?.id) {
      const files = await Promise.all(selectedFiles.map((file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        const individualDocument = ["freelancer", "consultant", "contractor"].includes(String(company.entityType || company.businessType || "").toLowerCase());
        reader.onload = () => resolve({ fileName: file.name, mimeType: file.type, dataUrl: reader.result, documentType: individualDocument ? "personal_identification" : "company_registration" });
        reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
        reader.readAsDataURL(file);
      })));
      const uploaded = await request("/kyc/documents", { method: "POST", body: { companyId: company.id, businessId: company.businessId || company.id, files } });
      const kycDocuments = (uploaded.files || []).map((file) => ({ documentId: file.documentId || file.id, documentType: file.documentType, fileName: file.fileName, mimeType: file.mimeType }));
      if (kycDocuments.length) await request(`/companies/${company.id}`, { method: "PATCH", body: { kycDocuments } });
    }
    companies = [company, ...companies.filter((entry) => entry.id !== company.id)];
    if ((currentUser?.subscriberType || "individual") === "individual") {
      const updated = await request("/me", {
        method: "PATCH",
        body: { subscriberType: "company" },
      });
      currentUser = updated.user;
    }
    if (companyStatus) companyStatus.textContent = `Saved ${company.name}.`;
    renderAccess();
    renderVerificationStatus();
  } catch (error) {
    if (companyStatus) companyStatus.textContent = error.message;
  }
});

if (!legacyAccessDestinations[legacyAccessTab]) {
  showTab(requestedTab(), { push: false });
  loadAccess();
}
