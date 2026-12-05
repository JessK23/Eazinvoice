// Synthetic foundation only. Not an authorization or entitlement engine.
export const modules = [
  {
    "id": "dashboard",
    "label": "Dashboard"
  },
  {
    "id": "ai",
    "label": "Eazy AI"
  },
  {
    "id": "sales",
    "label": "Sales & CRM"
  },
  {
    "id": "purchases",
    "label": "Purchases"
  },
  {
    "id": "inventory",
    "label": "Inventory"
  },
  {
    "id": "finance",
    "label": "Financial Transactions"
  },
  {
    "id": "accounting",
    "label": "Accounting"
  },
  {
    "id": "banking",
    "label": "Banking"
  },
  {
    "id": "reports",
    "label": "Reports & Analytics"
  },
  {
    "id": "tax",
    "label": "Tax & Compliance"
  },
  {
    "id": "tasks",
    "label": "Tasks & Approvals"
  },
  {
    "id": "documents",
    "label": "Documents"
  },
  {
    "id": "settings",
    "label": "Business Settings"
  },
  {
    "id": "account",
    "label": "My Account"
  },
  {
    "id": "help",
    "label": "Help & Support"
  }
] as const;
export type ModuleId = typeof modules[number]["id"];
export const fixtureCompanies = [{id:"fixture-a",label:"Sample Company A"},{id:"fixture-b",label:"Sample Company B"}] as const;
export type CompanyId = typeof fixtureCompanies[number]["id"];
export type ViewState = "loading"|"empty"|"denied"|"offline"|"error"|"ready";
export function fixtureScope(company:CompanyId,module:ModuleId){return ["synthetic",company,module] as const;}
export function findModules(query:string){return modules.filter(m=>m.label.toLowerCase().includes(query.trim().toLowerCase()));}
