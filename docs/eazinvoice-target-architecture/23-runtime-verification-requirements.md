# 23 — Runtime verification requirements

Static architecture is insufficient to prove: every Web/Mobile button’s actual request and redirect; deployed Render/Postgres source selection; persistence across restart; local disk document survival; KYC retrieval; live Razorpay/webhook/entitlement activation; email/WhatsApp; browser dynamic dashboard behavior; Android/deep-link behavior; bank reconciliation interaction; generated PDF lifecycle; duplicate-submit/idempotency under retry; and role/tier status codes in production.

Before Phase 3B.5, capture controlled traces for create/save/finalize/issue/preview/payment/KYC/subscription/report/AI actions on both clients, record request/response/persistence/accounting effects, and compare against the contracts in this package.

