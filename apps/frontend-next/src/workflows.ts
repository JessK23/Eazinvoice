// Functional inventory from existing dashboard navigation and server routes.
// Presence in this register is not an entitlement or permission grant.
export const workflows = {
"Sales & invoices":["Invoices","Create invoice","Customers","Receivables and ageing","Credit notes and refunds"],
"Purchases":["Purchase orders","Vendors","Vendor bills","Expenses","Payables and ageing","Vendor credits and recoveries"],
"Payments":["Receipts and payments","Payment requests","Allocations","Reversals","Customer refunds"],
"Accounting":["Accounting overview","Chart and trial balance","General ledger","Profit and loss","Balance sheet and cash flow","Opening balances and periods","Accounting governance"],
"Banking":["Banking overview","Bank book","Cash book","Reconciliation"],
"Reports":["Financial reports","GST position","Compliance calendar","GST and TDS drill-down"],
"Eazy AI":["AI workspace","Usage"],
"Settings":["Business profiles","Team access","API access","Approvals","Email and SMTP","Gateway settings","Notifications","Audit trail","Compliance profile","Subscription and billing","Account and KYC","Help and manuals"]
} as const;
export type WorkflowModule=keyof typeof workflows;
export const readRoutes = {invoices:"/invoices",customers:"/customers",payments:"/payments",allocations:"/payment-allocations",reports:"/reports/summary",workspaces:"/business/workspaces"} as const;
