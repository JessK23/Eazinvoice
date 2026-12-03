# 18 — Tier/role/entitlement traceability

| Concern | Authority | Presentation | Remediation |
|---|---|---|---|
| Plan catalog/limits | `plans.js` + server entitlement helpers | Web/mobile subscription and feature messaging | KEEP, EAZ-027 |
| KYC checkout eligibility | server eligibility helpers | subscription UI | preserve separate state, EAZ-003/004 |
| Workspace role/permissions | server workspace/team/access | client visibility/forms | EXPOSE accurate affordances, EAZ-028 |
| AI quota | server usage/plan gate | agent UI | shared gate, EAZ-026 |
| Admin review | admin identity/permissions | admin console | preserve, EAZ-004 |

UI restrictions are discoverability only; backend enforcement remains mandatory.

