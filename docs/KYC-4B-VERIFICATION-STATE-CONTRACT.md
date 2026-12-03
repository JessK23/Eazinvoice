# KYC-4B Verification-State Contract

Canonical persisted state: `pending_review`.

The fixture’s separate workflow `state` may remain `pending`, but `current_verification_state` now uses `pending_review`, matching migration 042 and the application persistence service. The pending scenario remains denied; only the storage enum was corrected. No runtime or database operations were performed.
