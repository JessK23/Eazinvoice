# 13 — Web/mobile current parity

| Feature | Web | Mobile | API | Status |
|---|---|---|---|---|
| Auth/OTP/Google | yes | yes | shared routes | PARITY, implementations differ |
| Business switching/profile | yes | yes | shared | PARITY/PARTIAL |
| Customers/vendors | dashboard forms | mobile forms | shared CRUD | PARITY |
| Invoice draft/finalize/archive/restore | dashboard/detail | app actions | shared lifecycle endpoints | PARITY/PARTIAL |
| PO/WO | dashboard | purchase route | PO endpoints/shared WO model | PARTIAL |
| Vendor bills/credits/refunds | dashboard | purchase/money forms | shared | PARTIAL |
| Reports/accounting | extensive dashboard | summary/read-only-oriented screens | shared | PARTIAL |
| Year-end | web controls | preview action | shared | PARTIAL |
| KYC | access/onboarding/admin | account upload | shared/admin | PARTIAL |
| Subscription | dedicated subscription page | account tab | shared/Razorpay | PARTIAL |
| Team/approvals/API keys | dashboard/settings | account/settings | shared | PARTIAL |
| AI | dashboard/agent surfaces | agent route | shared | PARITY/PARTIAL |
| WordPress | separate plugin | none | separate boundary | WEB/PLUGIN ONLY |

Same backend does not imply same validation, lifecycle display, or navigation. Existing mobile tests cover selected parity; see [18](./18-test-coverage-map.md). Device and live-browser proof is runtime-required.

