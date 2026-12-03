export const ACCOUNT_PROFILE_REQUIRED_FIELDS = ["name", "email", "phone"];
export const BUSINESS_PROFILE_REQUIRED_FIELDS = ["name", "businessType", "entityType"];

function hasValue(value) {
  return typeof value === "string" ? Boolean(value.trim()) : value !== null && value !== undefined;
}

function missingFields(record, requiredFields) {
  return requiredFields.filter((field) => !hasValue(record?.[field]));
}

export function getProfileSetupState(user, companies, activation = null) {
  const accountMissing = missingFields(user, ACCOUNT_PROFILE_REQUIRED_FIELDS);
  const companyList = Array.isArray(companies) ? companies : [];
  const activeCompany = companyList[0];
  const businessMissing = missingFields(activeCompany, BUSINESS_PROFILE_REQUIRED_FIELDS);
  const businessComplete = Boolean(activeCompany) && businessMissing.length === 0;

  const activationRequired = activation?.enforcementEnabled === true && activation?.activation?.complete === false;
  return {
    accountComplete: accountMissing.length === 0,
    businessComplete,
    accountMissing,
    businessMissing,
    activationRequired,
    needsSetup: activationRequired || accountMissing.length > 0 || !businessComplete,
    destination: activationRequired || accountMissing.length > 0
      ? "/apps/web/access.html?tab=profile"
      : "/apps/web/access.html?tab=company",
    activation: activation?.activation || null,
  };
}

export function showProfileSetupDialog(state, { documentRef = document } = {}) {
  if (!state?.needsSetup) return false;
  const dialog = documentRef.getElementById("profileSetupDialog");
  if (!dialog || dialog.open) return false;

  const accountStatus = dialog.querySelector("[data-profile-status=account]");
  const businessStatus = dialog.querySelector("[data-profile-status=business]");
  const personalKycStatus = dialog.querySelector("[data-profile-status=personal-kyc]");
  const companyKycStatus = dialog.querySelector("[data-profile-status=company-kyc]");
  const action = dialog.querySelector("[data-profile-setup-action]");
  const previousFocus = documentRef.activeElement;

  const setStatus = (element, complete) => {
    if (!element) return;
    element.textContent = complete ? "Complete" : "Needs attention";
    element.classList.toggle("is-complete", complete);
    element.classList.toggle("needs-attention", !complete);
  };
  setStatus(accountStatus, state.accountComplete);
  setStatus(businessStatus, state.businessComplete);
  setStatus(personalKycStatus, state.activation?.personalKyc?.complete === true);
  setStatus(companyKycStatus, state.activation?.companies?.every((entry) => entry.complete) === true);
  if (action) {
    action.href = state.destination;
    action.textContent = state.activationRequired ? "Begin Account Activation" : "Complete profile";
  }

  dialog.addEventListener("close", () => previousFocus?.focus?.(), { once: true });
  dialog.showModal();
  return true;
}
