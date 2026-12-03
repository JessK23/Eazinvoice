# 03 — Web information architecture

Target top-level structure: Account/Access; Business; Workspace. Workspace contains Command Center, Sales, Purchases, Banking, Accounting, Compliance, Reports and Eazy.

The existing web pages map as follows: `auth.html` → Account/Access; `access.html`, `onboarding.html`, `account-settings.html` → Account/Business boundary; `dashboard.html` → Workspace shell/Command Center and currently mixed modules; `subscription.html` → Business; `admin.html` → Admin/Governance; `invoice.html` → Sales detail; legal/manual/marketing pages remain non-workspace surfaces.

Target rule: Command Center summarizes and links. It does not own duplicate customer, vendor, invoice, accounting or report logic. Dedicated list/form/detail surfaces own their object workflow.

