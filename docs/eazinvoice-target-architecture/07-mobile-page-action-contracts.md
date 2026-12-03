# 07 — Mobile action contracts

Mobile route/forms are compact presentations of the same contracts: `handleForm` and `handleAction` must resolve to the same API operations as Web. Target end states are explicit: create/update returns to the object/list; preview returns to the preview; finalize/issue returns to authoritative detail; payment/refund/reversal returns to transaction history; KYC upload remains pending until submit/review; AI returns a draft or explanation, never an implicit post.

Current mobile calls already include customer/vendor creation, invoice/PO creation, invoice finalize/archive/restore/WhatsApp, PO issue, payment/refund/credit/reversal, reports, periods, team, settings and AI. The architectural conflict is parity of surface and validation, not evidence of a missing backend for most of these actions.

