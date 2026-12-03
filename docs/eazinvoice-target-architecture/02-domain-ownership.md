# 02 — Domain ownership

| Domain | Owns | Explicit boundary |
|---|---|---|
| Account / Access | identity, login, security, memberships, switcher | does not own operational transactions |
| Business | legal identity, profile, KYC, subscription, team/settings | does not become the workspace dashboard |
| Sales | customers, quotations, invoices, credit notes, customer payments | customer creation ends in customer flow |
| Purchases | vendors, PO/WO, bills, expenses, vendor credits, payments made | vendor creation ends in vendor flow |
| Banking | bank/cash accounts, transactions, reconciliation | matching is explicit |
| Accounting | chart, journals, ledger, periods, opening/year-end | posting authority remains backend |
| Compliance | GST/TDS obligations and review | derived from authoritative transactions |
| Reports | analysis and drilldown | read-only unless an explicit export action |
| Eazy | query/explain/prepare draft interface | never an independent financial authority |
| Admin/Governance | user control, KYC review, operational governance | separate from normal business workspace |

Related actions are links into the owning domain, not duplicated implementations.

