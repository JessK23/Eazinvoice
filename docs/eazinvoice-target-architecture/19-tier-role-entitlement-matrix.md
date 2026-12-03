# 19 — Tier, role and entitlement matrix

The target gate order is: authenticated → business membership → role/permission → plan entitlement/usage → KYC/business/lifecycle rule → execute. `apps/api/src/plans.js` remains the plan catalog: Free, Standard, Pro, Business and their existing limits/features. Server-side helpers remain authoritative; UI visibility is discoverability only. Admin/KYC permissions remain separate from customer business roles. Exact role-to-action matrix requires runtime inspection of membership fixtures and deployed configuration before 3B.5.

