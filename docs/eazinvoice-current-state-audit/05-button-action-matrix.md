# 05 — Button/action matrix

This is a static trace of representative and high-risk controls. Labels are not treated as proof of behavior.

| Surface/control | Handler/call | HTTP effect | State/navigation effect | Accounting/document effect | Evidence/status |
|---|---|---|---|---|---|
| Web auth submit | `auth.js` auth request helpers | auth signup/login/OTP/reset routes | session and redirect | none | CODE/TEST |
| Web dashboard invoice save | `dashboard.js` invoice form handler | `POST /invoices` | refresh/list/detail | draft persisted; posting depends on lifecycle | CODE |
| Web invoice finalize | dashboard action | `POST /invoices/:id/finalize` | status/number refresh | finalization and report sync; posting path | CODE |
| Web print/PDF | dashboard/invoice fetch | `GET /invoices/:id/pdf` or archived PDF | presentation/download | documented as presentation-only in current docs; runtime verify | CODE/DOC |
| Web PO issue | dashboard action | `POST /purchase-orders/:id/issue` | issued status | PO lifecycle/report sync | CODE |
| Web payment | dashboard action | invoice/PO/vendor bill payment route | payment list refresh | financial event/posting path | CODE |
| Mobile Save Draft | `handleForm` invoice/PO/WO | same API client create calls | rerender/status | draft write | CODE |
| Mobile finalize/archive/restore | `handleAction` | invoice finalize/archive/restore routes | state transition | document lifecycle/accounting linkage | CODE/TEST |
| Mobile AI command | `handleForm`/`api.aiAgent` | `/ai-agent/command` or `/ai/command` | draft/result shown | may create command draft, not necessarily post | CODE |
| Web KYC upload | access/onboarding handlers | `/kyc/documents` | references attached to company | registry write + legacy metadata derivation | CODE/TEST |
| Admin KYC approve/reject | `admin.js` | `/admin/kyc-review/:id` PATCH | KYC status changes | subscription eligibility may change on later evaluation | CODE/TEST |
| Subscription checkout | `subscription.js` | Razorpay order/verify | subscription + entitlement sync | no invoice business document | CODE |
| Profile save | access/account/mobile handlers | `/me`, `/companies/:id` | profile/business state; may change document readiness | indirect document-rendering inputs | CODE |

No static trace proves the complete DOM-to-runtime outcome for every dynamically generated dashboard control. **RUNTIME REQUIRED:** browser automation against each control, with request capture, is needed for a definitive button matrix. Existing tests cover selected routing/action regressions; see [18](./18-test-coverage-map.md).

