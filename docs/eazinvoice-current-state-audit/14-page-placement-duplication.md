# 14 — Placement, duplication and legacy surfaces

Observed, without recommending changes:

- Invoice/PO/WO workflows appear in the dashboard and mobile shell, with a separate `invoice.html` detail surface.
- Account/business/profile/subscription/KYC concerns appear across access, onboarding, account settings, dashboard and mobile account routes.
- API/domain logic is centralized in `server.js` plus services, while client controllers duplicate form/routing/formatting logic.
- KYC retains both registry references and legacy metadata/path fields.
- Runtime store and normalized Postgres persistence coexist; transition docs describe source-selection flags and fallback.
- Web pages include static/manual/marketing/preview surfaces in addition to active application surfaces.
- WordPress plugin ZIPs and source are a separate local-product implementation and should not be assumed equivalent to SaaS records.
- Several generated/dynamic dashboard controls have no complete static DOM inventory; handlers may be attached through delegation.

Status labels are intentionally conservative: a file can be active in direct navigation even if not linked from the main menu. Browser coverage is required to classify every surface as reachable/unreachable.

