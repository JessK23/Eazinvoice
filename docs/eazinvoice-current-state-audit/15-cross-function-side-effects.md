# 15 — Cross-function side-effect matrix

| Action | Name suggests | Actual domains touched in code | Persistence/navigation | Accounting/document/subscription effects |
|---|---|---|---|---|
| Save business/profile | profile | company/profile, KYC normalization, document references/readiness | company write; rerender/redirect varies | can alter future document rendering inputs |
| Upload KYC | KYC file | DocumentService + company metadata | registry + company reference | affects later paid eligibility |
| Approve KYC | review | admin/company state | review write | can permit paid checkout eligibility |
| Create subscription | billing | plan, KYC eligibility, entitlement sync | subscription/runtime/Postgres mirror | unlocks gated features |
| Finalize invoice | display/status | lifecycle, numbering, report sync, financial path, PDF/archive metadata | invoice state changes | posting/report effects |
| Print/PDF | presentation | PDF renderer/archive/document access | response/download | source separates it from finalization; runtime verify |
| Payment | payment | financial service/events/reports | payment write | AR/AP and ledger/report effects |
| Bank match | reconciliation | bank/reconciliation/accounting | match write | reconciliation summaries/possibly posting |
| AI command | assistant | plan usage, AI provider, draft/summary | usage log and possible domain draft | may create document draft; no automatic posting proven |
| Team role change | team | membership/permissions | team record | changes future access |

No surprising “Vendor → Invoice” or equivalent is asserted without trace evidence. The high-risk cross-domain paths above are confirmed by source references; exact UI button mapping remains runtime-required.

