export const REQUIREMENT_PURPOSES = Object.freeze({
  CORE_PROFILE: "CORE_PROFILE",
  DOCUMENT: "DOCUMENT",
  KYC_PAID_FEATURE: "KYC_PAID_FEATURE",
});

const ACCOUNT_CORE_FIELDS = Object.freeze(["name", "email", "phone"]);
const BUSINESS_CORE_FIELDS = Object.freeze(["name", "businessType", "entityType"]);
const DOCUMENT_FIELDS = Object.freeze({
  invoice: ["name", "entityType"],
  quotation: ["name", "entityType"],
  purchase_order: ["name", "entityType"],
  work_order: ["name", "entityType"],
});

const COUNTRY_ALIASES = Object.freeze({
  INDIA: "IN",
  IN: "IN",
  US: "US",
  USA: "US",
  "UNITED STATES": "US",
  "UNITED STATES OF AMERICA": "US",
});

const SUPPORTED_KYC_COUNTRIES = new Set(["IN", "US"]);

function hasValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  return typeof value === "string" ? Boolean(value.trim()) : value !== null && value !== undefined;
}

function missing(record, fields) {
  return fields.filter((field) => !hasValue(record?.[field]));
}

function normalizeCountryAlias(value) {
  const normalized = String(value || "").trim().toUpperCase();
  return COUNTRY_ALIASES[normalized] || normalized;
}

export function normalizeCountry(value) {
  const normalized = normalizeCountryAlias(value);
  return normalized || "IN";
}

export function normalizeEntityType(value) {
  return String(value || "company").trim().toLowerCase() || "company";
}

export function isIndividualEntity(value) {
  return ["individual", "freelancer", "consultant", "contractor", "sole proprietorship", "sole proprietor", "proprietor"]
    .includes(normalizeEntityType(value));
}

export function normalizeKycStatus(business = {}) {
  const value = String(business.kycStatus || business.reviewStatus || "not_started").trim().toLowerCase();
  if (["verified", "approved"].includes(value)) return "verified";
  if (["pending", "submitted", "pending_review", "additional_documents_required", "under_review", "kyc_pending"].includes(value)) return "submitted";
  if (value === "rejected") return "rejected";
  return "not_started";
}

export function resolveBusinessRegistrationRequirements(business = {}) {
  const entityType = normalizeEntityType(business.entityType || business.businessType);
  const legalStructure = String(business.legalStructure || "").trim().toLowerCase();
  const professional = ["freelancer", "consultant", "contractor"].includes(entityType);
  const requirements = professional ? ["personalPan", "aadhaarLast4"] : ["legalStructure", "entityPan"];
  if (legalStructure === "proprietorship") requirements.push("udyamNumber");
  if (["private_limited", "public_limited", "section_8"].includes(legalStructure)) requirements.push("cin");
  if (legalStructure === "llp") requirements.push("llpin");
  if (legalStructure === "trust") requirements.push("trustRegistrationNumber");
  if (legalStructure === "society") requirements.push("societyRegistrationNumber");
  if (["proprietorship", "private_limited", "public_limited", "llp", "section_8", "trust", "society"].includes(legalStructure)) requirements.push("gstNumber");
  return Object.freeze({ entityType, legalStructure, requiredIdentifiers: Object.freeze(requirements) });
}

function hasRequiredBusinessIdentifier(business = {}, user = {}, identifier) {
  if (identifier === "personalPan") return hasValue(user.panNumber) || hasValue(business.panNumber);
  if (identifier === "aadhaarLast4") return /^\d{4}$/.test(String(user.aadhaarLast4 || business.aadhaarLast4 || ""));
  if (identifier === "entityPan") return hasValue(business.panNumber);
  if (["cin", "llpin", "trustRegistrationNumber", "societyRegistrationNumber"].includes(identifier)) return hasValue(business.registrationNumber);
  return hasValue(business[identifier]);
}

// Legacy company status is descriptive history only. Feature eligibility must
// require an explicit server-produced online-verification result with current
// evidence; a manually entered verified/approved status is never sufficient.
export function hasAuthoritativeOnlineKycVerification(business = {}) {
  const verification = business.authoritativeKycVerification || business.currentKycVerification || null;
  if (!verification || typeof verification !== "object") return false;
  const state = String(verification.currentState || verification.state || verification.status || "").trim().toLowerCase();
  const source = String(verification.source || verification.provenance || verification.decisionSource || "").trim().toLowerCase();
  const evidenceValid = verification.evidenceValid === true || verification.currentEvidenceValid === true;
  const consentValid = verification.consentValid === true;
  return state === "verified"
    && ["online_provider", "authoritative_online", "provider"].includes(source)
    && evidenceValid
    && consentValid
    && verification.manualOverride !== true;
}

function kycRequirement(country, entityType) {
  const normalizedCountry = normalizeCountry(country);
  const individual = isIndividualEntity(entityType);
  const requiredFields = ["address"];
  const anyOf = [["addressProof", "kycDocuments", "documentNames", "documentFiles"]];

  if (normalizedCountry === "IN") {
    if (individual) requiredFields.push("panNumber", "aadhaarLast4");
    else anyOf.push(["panNumber", "gstNumber"]);
    return {
      requiredFields,
      anyOf,
      configuredCountry: true,
      countryModel: "india",
    };
  }

  if (normalizedCountry === "US") {
    if (individual) anyOf.push(["taxId", "kycDocuments", "documentNames", "documentFiles"]);
    else anyOf.push(["registrationNumber", "taxId", "kycDocuments", "documentNames", "documentFiles"]);
    return {
      requiredFields,
      anyOf,
      configuredCountry: true,
      countryModel: "international-us",
    };
  }

  if (individual) anyOf.push(["taxId", "kycDocuments", "documentNames", "documentFiles"]);
  else anyOf.push(["registrationNumber", "taxId", "kycDocuments", "documentNames", "documentFiles"]);

  return {
    requiredFields,
    anyOf,
    configuredCountry: false,
    countryModel: "generic-international",
  };
}

export function resolveProfileRequirements({
  user = {},
  business = {},
  purpose = REQUIREMENT_PURPOSES.CORE_PROFILE,
  documentType = "invoice",
} = {}) {
  const country = normalizeCountry(business.country || business.kycCountry);
  const entityType = normalizeEntityType(business.entityType || business.businessType);
  const normalizedPurpose = Object.values(REQUIREMENT_PURPOSES).includes(purpose)
    ? purpose
    : REQUIREMENT_PURPOSES.CORE_PROFILE;

  if (normalizedPurpose === REQUIREMENT_PURPOSES.CORE_PROFILE) {
    const accountMissing = missing(user, ACCOUNT_CORE_FIELDS);
    const businessMissing = missing(business, BUSINESS_CORE_FIELDS);
    return {
      purpose: normalizedPurpose,
      country,
      entityType,
      accountRequiredFields: [...ACCOUNT_CORE_FIELDS],
      businessRequiredFields: [...BUSINESS_CORE_FIELDS],
      accountMissing,
      businessMissing,
      complete: accountMissing.length === 0 && businessMissing.length === 0,
    };
  }

  if (normalizedPurpose === REQUIREMENT_PURPOSES.DOCUMENT) {
    const type = String(documentType || "invoice").trim().toLowerCase().replace(/[-\s]+/g, "_");
    const requiredFields = DOCUMENT_FIELDS[type] || DOCUMENT_FIELDS.invoice;
    const missingFields = missing(business, requiredFields);
    return {
      purpose: normalizedPurpose,
      country,
      entityType,
      documentType: type,
      requiredFields: [...requiredFields],
      missingFields,
      complete: missingFields.length === 0,
    };
  }

  const definition = kycRequirement(country, entityType);
  const missingFields = missing(business, definition.requiredFields);
  const missingAnyOf = definition.anyOf.filter((group) => !group.some((field) => hasValue(business?.[field])));
  const status = normalizeKycStatus(business);
  return {
    purpose: normalizedPurpose,
    country,
    entityType,
    requiredFields: definition.requiredFields,
    anyOf: definition.anyOf,
    missingFields,
    missingAnyOf,
    status,
    submitted: status === "submitted" || status === "verified",
    verified: status === "verified",
    complete: missingFields.length === 0 && missingAnyOf.length === 0,
    configuredCountry: definition.configuredCountry,
    unsupportedCountry: !definition.configuredCountry,
    countryModel: definition.countryModel,
    supportedCountries: [...SUPPORTED_KYC_COUNTRIES],
  };
}

export function resolveFeatureEligibility({
  user = {},
  business = {},
  plan = "free",
  subscriptionStatus = "inactive",
  featureRequiresPaidPlan = false,
  featureRequiresKyc = false,
  documentType = "",
} = {}) {
  const normalizedPlan = String(plan || "free").trim().toLowerCase();
  const normalizedSubscription = String(subscriptionStatus || "inactive").trim().toLowerCase();
  const paidEntitlement = normalizedPlan !== "free" && ["active", "trial", "trialing"].includes(normalizedSubscription);
  const core = resolveProfileRequirements({ user, business, purpose: REQUIREMENT_PURPOSES.CORE_PROFILE });
  const document = documentType
    ? resolveProfileRequirements({ business, purpose: REQUIREMENT_PURPOSES.DOCUMENT, documentType })
    : null;
  const kyc = resolveProfileRequirements({ business, purpose: REQUIREMENT_PURPOSES.KYC_PAID_FEATURE });
  kyc.verified = hasAuthoritativeOnlineKycVerification(business);

  let reason = "eligible";
  if (document && !document.complete) reason = "document_profile_incomplete";
  else if (featureRequiresPaidPlan && !paidEntitlement) reason = "paid_entitlement_required";
  else if (featureRequiresKyc && !kyc.verified) reason = "kyc_verification_required";

  return {
    allowed: reason === "eligible",
    reason,
    core,
    document,
    kyc,
    plan: normalizedPlan,
    subscriptionStatus: normalizedSubscription,
    paidEntitlement,
  };
}

export function resolveAccountActivationRequirements({ user = {}, companies = [] } = {}) {
  const companyList = Array.isArray(companies) ? companies : [];
  const core = resolveProfileRequirements({ user, business: companyList[0] || {}, purpose: REQUIREMENT_PURPOSES.CORE_PROFILE });
  const personalKyc = {
    authoritativeVerified: hasAuthoritativeOnlineKycVerification(user),
    complete: hasAuthoritativeOnlineKycVerification(user),
  };
  const companyRequirements = companyList.map((company) => {
    const profile = resolveProfileRequirements({ user, business: company, purpose: REQUIREMENT_PURPOSES.CORE_PROFILE });
    const kyc = resolveProfileRequirements({ business: company, purpose: REQUIREMENT_PURPOSES.KYC_PAID_FEATURE });
    const authoritative = hasAuthoritativeOnlineKycVerification(company);
    const registration = resolveBusinessRegistrationRequirements(company);
    const missingIdentifiers = registration.requiredIdentifiers.filter((identifier) => !hasRequiredBusinessIdentifier(company, user, identifier));
    return { businessId: company.businessId || company.id || null, profile, kyc: { ...kyc, authoritativeVerified: authoritative }, registration, missingIdentifiers, complete: profile.complete && missingIdentifiers.length === 0 && authoritative };
  });
  const applicableKycComplete = companyRequirements.length > 0
    ? companyRequirements.every((entry) => entry.complete)
    : personalKyc.complete;
  const complete = core.complete && applicableKycComplete;
  return {
    complete,
    account: core,
    personalKyc,
    companies: companyRequirements,
    status: complete ? "active" : "activation_required",
    policy: "universal_no_exemption",
  };
}
