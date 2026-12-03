# 06 — Current implemented user flows

```mermaid
flowchart TD
  A[Auth page] --> B{login/signup/OTP/Google}
  B --> C[session token]
  C --> D{business exists?}
  D -- no --> E[onboarding/profile]
  D -- yes --> F[workspace/dashboard]
  E --> F
  F --> G[customer/vendor/profile]
  F --> H[invoice draft]
  H --> I[POST invoice]
  I --> J[finalize]
  J --> K[number/report sync/posting path]
  K --> L[PDF/email/WhatsApp/payment/archive]
  F --> M[PO/WO draft]
  M --> N[issue]
  F --> O[reports/accounting/bank/compliance]
  F --> P[KYC upload]
  P --> Q[admin review]
  Q --> R[verified/rejected]
  R --> S[paid-plan eligibility/checkout]
```

Other current flows: payment → financial event/report sync; vendor bill → payable/payment; bank statement import → suggestions → reconciliation match; period readiness → open/close actions; year-end preview → close/reopen; team invite → accept → role/status; AI command → usage gate → draft/summary. These are derived from route blocks and mobile handlers; exact browser navigation and external provider behavior are runtime-required.

