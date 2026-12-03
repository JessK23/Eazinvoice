const FLAG = "EAZINVOICE_AUTOMATED_COMPANY_KYC";
export function automatedCompanyKycEnabled({ flags = globalThis.__EAZINVOICE_FLAGS__ || {} } = {}) { return flags[FLAG] === true; }

export function createCompanyKycWizard({ root, selectedBusinessId, selectedCompanyName, steps, onStep } = {}) {
  if (!root) throw new Error("KYC wizard root is required");
  if (!automatedCompanyKycEnabled()) { root.hidden = true; return { enabled: false, destroy() {} }; }
  const ordered = steps || [];
  root.hidden = false;
  root.querySelector("[data-kyc-company-name]")?.replaceChildren(document.createTextNode(selectedCompanyName || "Selected company"));
  root.dataset.businessId = selectedBusinessId || "";
  const render = (active = ordered.find((step) => !step.complete && step.applicable)?.id || "final") => {
    root.querySelectorAll("[data-kyc-step]").forEach((node) => { const step = ordered.find((item) => item.id === node.dataset.kycStep); const current = step?.id === active; node.dataset.status = current ? "current" : step?.complete ? "complete" : step?.applicable === false ? "not-applicable" : "locked"; const button = node.querySelector("[data-kyc-start]"); if (button) button.disabled = !current || step?.applicable === false; });
  };
  root.addEventListener("click", async (event) => { const button = event.target.closest("[data-kyc-start]"); if (!button || button.disabled) return; button.disabled = true; button.textContent = "Checking mock provider…"; const result = await onStep?.(button.dataset.kycStart, selectedBusinessId); const step = ordered.find((item) => item.id === button.dataset.kycStart); if (result?.outcome === "verified") step.complete = true; button.textContent = result?.outcome === "verified" ? "Verified (mock)" : `Result: ${result?.outcome || "pending"}`; render(ordered.find((item) => !item.complete && item.applicable)?.id || "final"); });
  render();
  return { enabled: true, render, destroy() {} };
}

export { FLAG as AUTOMATED_COMPANY_KYC_FLAG };
