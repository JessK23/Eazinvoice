# KYC-2B Foundation Schema Proposal

This proposal is not registered or executed. It is intentionally separate from the Phase 3E.2K acceptance migrations.

Proposed tables: `kyc_verification_cases`, `kyc_consents`, `kyc_provider_attempts`, `kyc_evidence`, `kyc_decisions`, and `kyc_provider_events`.

Every row requires `user_id`; company-bound rows require `business_id` and composite ownership checks. RLS must use the existing trusted company context and must not accept a client-supplied business identifier as proof of access.

Provider callbacks require a unique `(provider, external_event_id)` key and verified signatures before durable processing. Decision history is append-only. Evidence stores provider references, hashes, timestamps and expiry metadata, not raw Aadhaar numbers, OTPs, access tokens or unnecessary document binaries.

The production manual KYC routes remain authoritative until provider onboarding, migration review and runtime acceptance are separately approved.
