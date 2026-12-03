# 02 — Web page/surface inventory

| ID | Page/surface | Entry file / script | Main function and observed actions | Status / evidence |
|---|---|---|---|---|
| WEB-01 | Public home | `apps/web/index.html`, `home.js`, `home-carousel.js` | marketing, product selectors, auth/navigation links | ACTIVE; CODE |
| WEB-02 | Auth | `auth.html`, `auth.js` | sign up, login, OTP/password reset, Google | ACTIVE; CODE/TEST |
| WEB-03 | Onboarding | `onboarding.html`, `onboarding.js` | business/profile setup and document readiness | ACTIVE/PARTIAL; CODE |
| WEB-04 | Access/account | `access.html`, `access.js` | account profile, business profile, plan summary | ACTIVE; CODE/TEST |
| WEB-05 | Dashboard/workspace | `dashboard.html`, `dashboard.js` | workspace dashboard, customers/vendors, invoices, PO/WO, reports, accounting and operational panels | ACTIVE; CODE/TEST |
| WEB-06 | Invoice detail | `invoice.html` | invoice/document view and action affordances | ACTIVE/possibly overlapping dashboard; CODE |
| WEB-07 | Subscription | `subscription.html`, `subscription.js` | plan catalog, Razorpay checkout initiation | ACTIVE; CODE |
| WEB-08 | Subscription confirmation | `subscription-confirmation.html`, JS | post-checkout result | ACTIVE/PARTIAL; CODE |
| WEB-09 | Admin login | `admin-login.html`, JS | admin authentication | ACTIVE; CODE |
| WEB-10 | Admin console | `admin.html`, `admin.js` | users, money, persistence, gateway, KYC review, operations, recurring jobs | ACTIVE; CODE/TEST |
| WEB-11 | Account settings | `account-settings.html`, JS | settings/security/workspace controls | ACTIVE; CODE |
| WEB-12 | Mobile app information | `mobile-app.html`, JS | mobile product/download promotion | ACTIVE marketing surface; CODE |
| WEB-13 | Delete account | `delete-account.html` | account-deletion information/entry | ACTIVE/flow runtime required |
| WEB-14 | Privacy | `privacy.html` | privacy/legal content | ACTIVE static |
| WEB-15 | Logo preview | `logo-preview.html` | internal/visual preview | UNKNOWN/experimental |
| WEB-16 | User manual | `user-manual-web.html` | documentation | ACTIVE static |

**Navigation:** `nav.js` is shared; dashboard routing is implemented in `dashboard.js` with dynamic panels/modals, and auth/access/onboarding pages link into the workspace. There is no server-side SPA router; the HTTP server serves static files. Exact browser URL/hash transitions and all dynamically generated controls require runtime verification.

**Restrictions:** API calls, not page labels, are the source for auth/business/plan/KYC restrictions. See [16](./16-api-inventory.md) and [07](./07-business-rules.md).

