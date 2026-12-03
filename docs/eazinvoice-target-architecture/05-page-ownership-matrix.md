# 05 — Page ownership matrix

| Current surface | Target owner | Primary purpose | Architectural direction |
|---|---|---|---|
| Home/dashboard | Command Center | summary, alerts, shortcuts | keep as summary; remove duplicate module authority |
| Access/account | Account / Access | identity and account controls | keep account concerns; link Business explicitly |
| Onboarding | Business | create/select business and readiness | separate account completion from business/KYC state |
| Account settings | Business Settings / Account Settings | settings/security/workspace configuration | clarify ownership |
| Subscription | Business | current plan, upgrade, entitlement status | keep as dedicated business surface |
| Dashboard customer UI | Sales → Customers | customer master and contextual links | consolidate under Sales |
| Dashboard vendor UI | Purchases → Vendors | vendor master and contextual links | consolidate under Purchases |
| Invoice UI/detail | Sales → Invoices | draft/detail/lifecycle/payment | keep authoritative sales surface |
| PO/WO UI | Purchases | draft/issue/detail | keep; separate from invoice semantics |
| Report panels | Reports | analysis/drilldown | one authoritative reporting area |
| Accounting panels | Accounting | ledger/periods/year-end | keep distinct from reports |
| Mobile `money` | Banking | bank/cash/reconciliation | target Banking ownership |
| Mobile `more` | Accounting/Compliance/Eazy gateway | navigation, not duplicate authority | split conceptual ownership |
| Admin console | Admin/Governance | review and operations | keep separate |

This is classification only. No MOVE, SPLIT or CONSOLIDATE operation was performed.

