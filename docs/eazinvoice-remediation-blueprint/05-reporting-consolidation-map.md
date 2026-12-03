# 05 — Reporting consolidation map

Current surfaces: dashboard KPI/attention cards, web dashboard report panels, mobile `reports`, mobile compliance views, `/reports/summary`, `/reports`, financial report routes, accounting summaries and Postgres report rows. They overlap in presentation and may select different runtime/Postgres sources.

Target owner: Workspace → Reports. Reports reads authoritative accounting/operational data and drills into objects; Command Center only summarizes/links; Compliance owns GST/TDS review; Accounting owns ledger reports. EAZ-005/006/033. No report surface is retired until source parity, callers, Web/Mobile/Eazy migration and runtime verification pass.

